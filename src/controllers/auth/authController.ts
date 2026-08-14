import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import sequelize from "../../config/database";
import Email from "../../models/Email";
import Rol from "../../models/Rol";
import User from "../../models/Users";
import { Request, Response } from "express";
import crypto from "crypto";
import { sendPasswordResetEmail } from "../../services/email.service";

export const register = async (req: Request, res: Response) => {
  const { numeroEmp, nombre, email, password } = req.body;

  console.log(numeroEmp, nombre, email, password)

  const t = await sequelize.transaction();

  try {
    // 🔹 Validar si el correo ya existe
    const emailExists = await Email.findOne({
      where: { Description: email },
      transaction: t,
    });

    if (emailExists) {
      throw new Error("Correo ya existe");
    }

    // 🔹 Crear registro de correo
    const emailRecord = await Email.create(
      { Description: email, State: true },
      { transaction: t },
    );

    // 🔹 Hashear contraseña
    const hashedPassword = await bcrypt.hash(password, 10);

    // 🔹 Crear usuario
    const userRecord = await User.create(
      {
        Name: nombre,
        ID_Rol: 4,
        ID_Email: emailRecord.ID_Email,
        ID_Netsuite: numeroEmp,
        Password: hashedPassword,
        State: true,
      },
      { transaction: t },
    );

    await t.commit();

    return res.status(201).json({
      message: "Usuario registrado con éxito",
      user: {
        id: userRecord.ID_User,
        name: userRecord.Name,
      },
    });
  } catch (error) {
    await t.rollback();
    console.error("Error registro:", error);
    return res.status(400).json({
      message: error instanceof Error ? error.message : "Error en el servidor",
    });
  }
};

export const login = async (req: Request, res: Response) => {
  const { email, password, rememberMe } = req.body;
  console.log('Entro al login')

  try {
    const emailData = await Email.findOne({
      where: { Description: email },
    });

    if (!emailData) {
      return res.status(401).json({ message: "Credenciales inválidas" });
    }

    const user = await User.findOne({
      where: { ID_Email: emailData.ID_Email },
    });

    if (!user || !user.State) {
      return res.status(401).json({ message: "Credenciales inválidas" });
    }

    const rol = await Rol.findByPk(user.ID_Rol);
    if (!rol) {
      return res.status(401).json({ message: "Credenciales inválidas" });
    }

    const isValid = await bcrypt.compare(password, user.Password);
    if (!isValid) {
      return res.status(401).json({ message: "Credenciales inválidas" });
    }

    const accessToken = jwt.sign(
      {
        id: user.ID_User,
        name: user.Name,
        role: user.ID_Rol,
        roleName: rol.Description,
        netsuiteId: user.ID_Netsuite,
      },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" },
    );

    const refreshToken = jwt.sign(
      { id: user.ID_User },
      process.env.JWT_REFRESH_SECRET as string,
      {
        expiresIn: rememberMe ? "30d" : "1d",
      },
    );

    return res.json({
      accessToken,
      refreshToken,
      message: "Inicio de sesión exitoso",
    });
  } catch (error) {
    return res.status(500).json({ message: "Error al iniciar sesión" });
  }
};

export const refreshAccessToken = async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(401).json({ message: "No autorizado" });
  }

  try {
    const payload = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET as string,
    ) as any;

    const user = await User.findByPk(payload.id);

    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    const rol = await Rol.findByPk(user.ID_Rol);

    const newAccessToken = jwt.sign(
      {
        id: user.ID_User,
        name: user.Name,
        role: user.ID_Rol,
        roleName: rol?.Description,
        netsuiteId: user.ID_Netsuite,
      },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" },
    );

    return res.json({ accessToken: newAccessToken });
  } catch {
    return res.status(403).json({ message: "Refresh token inválido" });
  }
};

export const logout = async (req: Request, res: Response) => {
  return res.json({ message: "Sesión cerrada correctamente" });
};

export const requestPasswordReset = async (req: Request, res: Response) => {
  const email = req.body.data;

  try {
    const emailData = await Email.findOne({
      where: { Description: email },
    });

    if (!emailData) {
      return res.json({
        message: "Si el correo existe, se enviará un enlace.",
      });
    }

    const user = await User.findOne({
      where: { ID_Email: emailData.ID_Email },
    });

    if (!user) {
      return res.json({
        message: "Si el correo existe, se enviará un enlace.",
      });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.ResetToken = hashedToken;
    user.ResetTokenExpires = new Date(Date.now() + 10 * 60 * 1000);

    await user.save();

    const frontendUrl = process.env.FRONTEND_ORIGINS;

    if (!frontendUrl) {
      throw new Error("FRONTEND_ORIGINS no está definido en .env");
    }

    const resetLink = `${frontendUrl}/reset-password/${resetToken}`;

    await sendPasswordResetEmail(email, resetLink);

    return res.json({
      message: "Si el correo existe, se enviará un enlace.",
    });
  } catch (error) {
    return res.status(500).json({ message: "Error interno" });
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  const { token, newPassword } = req.body;

  try {
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      where: {
        ResetToken: hashedToken,
      },
    });

    if (
      !user ||
      !user.ResetTokenExpires ||
      user.ResetTokenExpires < new Date()
    ) {
      return res.status(400).json({ message: "Token inválido o expirado" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    user.Password = hashedPassword;
    user.ResetToken = null;
    user.ResetTokenExpires = null;

    await user.save();

    return res.json({ message: "Contraseña actualizada correctamente" });
  } catch (error) {
    return res.status(500).json({ message: "Error interno" });
  }
};
