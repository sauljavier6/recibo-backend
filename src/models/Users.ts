import { Table, Model, Column, DataType, PrimaryKey, AutoIncrement, ForeignKey, BelongsTo } from "sequelize-typescript";
import Rol from './Rol';
import Email from './Email';

@Table({ tableName: "Users" })
export default class Users extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column({ type: DataType.INTEGER })
  declare ID_User: number;

  @Column({ type: DataType.STRING, allowNull: false })
  declare Name: string;

  @Column({ type: DataType.INTEGER, allowNull: true })
  declare ID_Netsuite: number;

  @ForeignKey(() => Rol)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare ID_Rol: number;

  @BelongsTo(() => Rol)
  rol?: Rol;

  @ForeignKey(() => Email)
  @Column({ type: DataType.INTEGER, allowNull: false })
  declare ID_Email: number;

  @BelongsTo(() => Email)
  email?: Email;

  @Column({ type: DataType.STRING, allowNull: false })
  declare Password: string;

  @Column({ type: DataType.BOOLEAN, allowNull: true, defaultValue: true })
  declare State: boolean;

  @Column({ type: DataType.STRING, allowNull: true })
  declare ResetToken: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  declare ResetTokenExpires: Date | null;
}
