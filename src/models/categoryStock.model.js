import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const CategoryStock = sequelize.define(
  'CategoryStock',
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
    variantId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    sizeId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    quantity: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: 'category_stocks',
    paranoid: true,
    indexes: [
      {
        fields: ['category_id', 'variant_id', 'size_id'],
      },
    ],
  }
);

export default CategoryStock;

