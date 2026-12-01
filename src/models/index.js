import sequelize from '../config/database.js';
import Account from './account.model.js';
import AccountTransaction from './accountTransaction.model.js';
import User from './user.model.js';
import OtpCode from './otpCode.model.js';

Account.hasMany(AccountTransaction, {
  foreignKey: 'accountId',
  as: 'transactions',
  onDelete: 'CASCADE',
});

AccountTransaction.belongsTo(Account, {
  foreignKey: 'accountId',
  as: 'account',
});

const db = {
  sequelize,
  Account,
  AccountTransaction,
  User,
  OtpCode,
};

export default db;
