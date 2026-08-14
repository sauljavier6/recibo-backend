import {
    Table,
    Model,
    Column,
    DataType,
    PrimaryKey,
    AutoIncrement,
    ForeignKey,
    BelongsTo,
} from "sequelize-typescript";

import Order from "./Order";

@Table({ tableName: "OrderLine" })
export default class OrderLine extends Model {
    @PrimaryKey
    @AutoIncrement
    @Column(DataType.INTEGER)
    declare ID_OrderLine: number;

    @ForeignKey(() => Order)
    @Column(DataType.INTEGER)
    declare ID_Order: number;

    @BelongsTo(() => Order)
    order?: Order;

    @Column(DataType.BIGINT)
    declare CitadelLineId: number;

    @Column(DataType.STRING(100))
    declare ItemCode: string;

    @Column(DataType.STRING(100))
    declare UPC: string;

    @Column(DataType.TEXT)
    declare Description: string;

    @Column(DataType.DECIMAL(18, 4))
    declare QuantityOrdered: number;

    @Column(DataType.DECIMAL(18, 4))
    declare QuantityReceived: number;

    @Column(DataType.DECIMAL(18, 4))
    declare Difference: number;

    @Column(DataType.DECIMAL(18, 4))
    declare Price: number;

    @Column(DataType.STRING(100))
    declare Unit: string;

    @Column(DataType.STRING(150))
    declare Store: string;

    @Column(DataType.STRING(100))
    declare LineStatus: string;

    @Column(DataType.STRING(100))
    declare ReceiptStatus: string;

    @Column(DataType.STRING(20))
    declare TrafficLight: string;

    @Column(DataType.TEXT)
    declare Observations: string;

    @Column(DataType.TEXT)
    declare Payload: string;

    @Column(DataType.DATE)
    declare LastUpdate: Date;
}