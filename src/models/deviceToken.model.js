import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const DeviceToken = sequelize.define(
  'DeviceToken',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    token: {
      type: DataTypes.STRING(512),
      allowNull: false,
    },
    platform: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: 'android',
    },
    lastUsedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: 'device_tokens',
    indexes: [{ unique: true, name: 'token', fields: ['token'] }],
  }
);

export default DeviceToken;

