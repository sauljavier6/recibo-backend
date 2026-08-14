//dbFinanzaPro.ts

import { Sequelize } from "sequelize-typescript";
import dotenv from "dotenv";
import Users from "../models/Users";
import Rol from "../models/Rol";
import Phone from "../models/Phone";
import Email from "../models/Email";
import Order from "../models/Order";
import OrderLine from "../models/OrderLine";

dotenv.config();

const sequelizeFP = new Sequelize({
  dialect: "mssql",
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 1433,
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  models: [
   Users, Rol, Phone, Email, Order, OrderLine
  ],

  logging: false,
  pool: {
    max: 20,
    min: 2,
    idle: 10000,
    acquire: 60000
  },

  dialectOptions: {
    options: {
      encrypt: false,
      trustServerCertificate: true,
      enableArithAbort: true,
      requestTimeout: 300000
    }
  },

  benchmark: true
});

export default sequelizeFP;