import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const PlyItem = sequelize.define(
  'PlyItem',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    thickness: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Thickness is required (e.g. 18 mm)' },
      },
    },
    lengthFt: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
    },
    widthFt: {
      type: DataTypes.DECIMAL(6, 2),
      allowNull: false,
    },
    sqFt: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    ratePerSqFt: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: { args: [0], msg: 'Rate per sq.ft must be 0 or greater' },
      },
    },
  },
  {
    tableName: 'ply_items',
    paranoid: true,
  }
);

export default PlyItem;

