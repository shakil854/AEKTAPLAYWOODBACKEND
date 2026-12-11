import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const ItemCategory = sequelize.define(
  'ItemCategory',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(80),
      allowNull: false,
    },
    gujaratiName: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    slug: {
      type: DataTypes.STRING(90),
      allowNull: false,
    },
    layoutType: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: 'PLY_TABLE',
    },
    sizeUnit: {
      type: DataTypes.ENUM('ft', 'in'),
      allowNull: false,
      defaultValue: 'ft',
    },
    leftColLabel: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: 'Thickness & S.F. Bhav',
    },
    rightColLabel: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: 'Size (Feet)',
    },
  },
  {
    tableName: 'item_categories',
    paranoid: true,
    indexes: [{ unique: true, name: 'uq_item_categories_slug', fields: ['slug'] }],
  }
);

export default ItemCategory;

