import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const PlyStock = sequelize.define(
  'PlyStock',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    thicknessId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    sizeId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    notes: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  {
    tableName: 'ply_stocks',
    paranoid: true,
    indexes: [
      {
        unique: true,
        fields: ['thickness_id', 'size_id'],
      },
    ],
  }
);

export default PlyStock;

