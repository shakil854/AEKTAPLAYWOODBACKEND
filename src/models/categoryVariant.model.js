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
    feetPerPiece: {
      type: DataTypes.DECIMAL(8, 2),
      allowNull: true,
    },
  },
  {
    tableName: 'category_variants',
    paranoid: true,
  }
);

export default CategoryVariant;

