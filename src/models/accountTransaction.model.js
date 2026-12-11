import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const AccountTransaction = sequelize.define(
  'AccountTransaction',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    accountId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('UDHAR', 'JAMA', 'CASH'),
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      validate: {
        min: { args: [0.01], msg: 'Amount must be greater than 0' },
      },
    },
    note: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    transactionDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'account_transactions',
    paranoid: true,
  }
);

export default AccountTransaction;

