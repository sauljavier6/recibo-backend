import {
    Table,
    Model,
    Column,
    DataType,
    PrimaryKey,
    AutoIncrement,
    HasMany,
} from "sequelize-typescript";

import VendorOrderLine from "./OrderLine";

@Table({ tableName: "Order" })
export default class Order extends Model {
    @PrimaryKey
    @AutoIncrement
    @Column(DataType.INTEGER)
    declare ID_Order: number;

    @Column(DataType.BIGINT)
    declare CitadelOrderId: number;

    @Column({
        type: DataType.STRING(50),
        allowNull: false,
    })
    declare PurchaseOrder: string;

    @Column(DataType.STRING(20))
    declare StatusCode: string;

    @Column(DataType.STRING(150))
    declare Status: string;

    @Column(DataType.INTEGER)
    declare InvoiceId: number;

    @Column(DataType.STRING(100))
    declare InvoiceNumber: string;

    @Column(DataType.STRING(100))
    declare InvoiceStatus: string;

    @Column(DataType.INTEGER)
    declare Version: number;

    @Column(DataType.INTEGER)
    declare TotalSkusReceived: number;

    @Column(DataType.INTEGER)
    declare TotalSkusOrder: number;

    @Column(DataType.DECIMAL(18, 4))
    declare TotalQuantity: number;

    @Column(DataType.STRING(250))
    declare Store: string;

    @Column(DataType.BOOLEAN)
    declare AllowReceiving: boolean;

    @Column(DataType.TEXT)
    declare BlockingMessage: string;

    @Column(DataType.TEXT)
    declare Payload: string;

    @Column(DataType.DATE)
    declare SyncDate: Date;

    @Column(DataType.DATE)
    declare SentToCitadelDate: Date;

    @Column(DataType.BOOLEAN)
    declare SentToCitadel: boolean;

    @HasMany(() => VendorOrderLine)
    lines?: VendorOrderLine[];
}