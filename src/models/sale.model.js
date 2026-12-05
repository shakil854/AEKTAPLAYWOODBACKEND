import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const Sale = sequelize.define(
  'Sale',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    invoiceNumber: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
    saleDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    customerName: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    customerPhone: {
      type: DataTypes.STRING(30),
      allowNull: true,
    },
    customerAddress: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    accountId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    paymentType: {
      type: DataTypes.ENUM('CASH', 'UDHAR', 'JAMA'),
      allowNull: false,
      defaultValue: 'CASH',
    },
    accountTransactionId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    totalAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
    },
    notes: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    createdBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    tableName: 'sales',
    paranoid: true,
  }
);

export default Sale;

