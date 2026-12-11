import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const CategorySize = sequelize.define(
  'CategorySize',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    categoryId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    label: {
      type: DataTypes.STRING(60),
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
    isCustomOrderSize: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    tableName: 'category_sizes',
    paranoid: true,
  }
);

export default CategorySize;

