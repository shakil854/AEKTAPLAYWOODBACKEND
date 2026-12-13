import sequelize from '../config/database.js';
import Account from './account.model.js';
import AccountTransaction from './accountTransaction.model.js';
import User from './user.model.js';
import DeviceToken from './deviceToken.model.js';
import OtpCode from './otpCode.model.js';
import PlyThickness from './plyThickness.model.js';
import PlySize from './plySize.model.js';
import PlyStock from './plyStock.model.js';
import PlyItem from './plyItem.model.js';
import ItemCategory from './itemCategory.model.js';
import CategoryVariant from './categoryVariant.model.js';
import CategorySize from './categorySize.model.js';
import Sale from './sale.model.js';
import SaleItem from './saleItem.model.js';
import CategoryStock from './categoryStock.model.js';
import PurchaseOrder from './purchaseOrder.model.js';
import PurchaseOrderItem from './purchaseOrderItem.model.js';
import Vendor from './vendor.model.js';

Account.hasMany(AccountTransaction, {
  foreignKey: 'accountId',
  as: 'transactions',
  onDelete: 'CASCADE',
});

AccountTransaction.belongsTo(Account, {
  foreignKey: 'accountId',
  as: 'account',
});

PlyThickness.hasMany(PlyStock, {
  foreignKey: 'thicknessId',
  as: 'stocks',
  onDelete: 'CASCADE',
});

PlyStock.belongsTo(PlyThickness, {
  foreignKey: 'thicknessId',
  as: 'thickness',
});

PlySize.hasMany(PlyStock, {
  foreignKey: 'sizeId',
  as: 'stocks',
  onDelete: 'CASCADE',
});

PlyStock.belongsTo(PlySize, {
  foreignKey: 'sizeId',
  as: 'size',
});

ItemCategory.hasMany(CategoryVariant, {
  foreignKey: 'categoryId',
  as: 'variants',
  onDelete: 'CASCADE',
});

CategoryVariant.belongsTo(ItemCategory, {
  foreignKey: 'categoryId',
  as: 'category',
});

ItemCategory.hasMany(CategorySize, {
  foreignKey: 'categoryId',
  as: 'sizes',
  onDelete: 'CASCADE',
});

CategorySize.belongsTo(ItemCategory, {
  foreignKey: 'categoryId',
  as: 'category',
});

Sale.hasMany(SaleItem, {
  foreignKey: 'saleId',
  as: 'items',
  onDelete: 'CASCADE',
});

SaleItem.belongsTo(Sale, {
  foreignKey: 'saleId',
  as: 'sale',
});

Account.hasMany(Sale, {
  foreignKey: 'accountId',
  as: 'sales',
  onDelete: 'SET NULL',
});

Sale.belongsTo(Account, {
  foreignKey: 'accountId',
  as: 'account',
});

ItemCategory.hasMany(CategoryStock, {
  foreignKey: 'categoryId',
  as: 'stocks',
  onDelete: 'CASCADE',
});

CategoryStock.belongsTo(ItemCategory, {
  foreignKey: 'categoryId',
  as: 'category',
});

CategoryVariant.hasMany(CategoryStock, {
  foreignKey: 'variantId',
  as: 'stocks',
  onDelete: 'CASCADE',
});

CategoryStock.belongsTo(CategoryVariant, {
  foreignKey: 'variantId',
  as: 'variant',
});

CategorySize.hasMany(CategoryStock, {
  foreignKey: 'sizeId',
  as: 'stocks',
  onDelete: 'CASCADE',
});

CategoryStock.belongsTo(CategorySize, {
  foreignKey: 'sizeId',
  as: 'size',
});

PurchaseOrder.hasMany(PurchaseOrderItem, {
  foreignKey: 'purchaseOrderId',
  as: 'items',
  onDelete: 'CASCADE',
});

PurchaseOrderItem.belongsTo(PurchaseOrder, {
  foreignKey: 'purchaseOrderId',
  as: 'order',
});

Vendor.hasMany(PurchaseOrder, {
  foreignKey: 'vendorId',
  as: 'orders',
  onDelete: 'SET NULL',
});

PurchaseOrder.belongsTo(Vendor, {
  foreignKey: 'vendorId',
  as: 'vendor',
});

User.hasMany(DeviceToken, {
  foreignKey: 'userId',
  as: 'deviceTokens',
  onDelete: 'CASCADE',
});

DeviceToken.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user',
});

const db = {
  sequelize,
  Account,
  AccountTransaction,
  User,
  DeviceToken,
  OtpCode,
  PlyThickness,
  PlySize,
  PlyStock,
  PlyItem,
  ItemCategory,
  CategoryVariant,
  CategorySize,
  Sale,
  SaleItem,
  CategoryStock,
  PurchaseOrder,
  PurchaseOrderItem,
  Vendor,
};

export default db;
