import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const PlyThickness = sequelize.define(
  'PlyThickness',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Thickness name is required (e.g. 18 mm)' },
      },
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
    tableName: 'ply_thicknesses',
    paranoid: true,
    indexes: [{ unique: true, name: 'name', fields: ['name'] }],
  }
);

export default PlyThickness;

