import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const PlySize = sequelize.define(
  'PlySize',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    label: {
      type: DataTypes.STRING(50),
      allowNull: false,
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
  },
  {
    tableName: 'ply_sizes',
    paranoid: true,
  }
);

export default PlySize;

