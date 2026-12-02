import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const CategoryVariant = sequelize.define(
  'CategoryVariant',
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
    name: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    rate: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    rateUnit: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'sf',
    },
  },
  {
    tableName: 'category_variants',
  }
);

export default CategoryVariant;

