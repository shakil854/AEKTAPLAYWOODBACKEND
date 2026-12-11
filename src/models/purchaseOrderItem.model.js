import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const PurchaseOrderItem = sequelize.define(
  'PurchaseOrderItem',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    purchaseOrderId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    categoryId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    variantId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    sizeId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    itemName: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    sizeLabel: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    sizeUnit: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    lengthVal: {
      type: DataTypes.DECIMAL(8, 2),
      allowNull: true,
    },
    widthVal: {
      type: DataTypes.DECIMAL(8, 2),
      allowNull: true,
    },
    sqFt: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    feetPerPiece: {
      type: DataTypes.DECIMAL(8, 2),
      allowNull: true,
    },
    rateUnit: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'pis',
    },
    quantity: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 1,
    },
    doorSpec: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    sortOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: 'purchase_order_items',
    paranoid: true,
  }
);

export default PurchaseOrderItem;

