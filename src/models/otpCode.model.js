import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const OtpCode = sequelize.define(
  'OtpCode',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    email: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    codeHash: {
      type: DataTypes.STRING(128),
      allowNull: false,
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    used: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: 'otp_codes',
    paranoid: true,
  }
);

export default OtpCode;

