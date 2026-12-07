const mongoose = require('mongoose');
const { validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const {
  USER_ROLES,
  LEAD_CATEGORIES,
  QUOTATION_STATUSES,
  FOLLOW_UP_PRIORITIES,
} = require('../config/constants');
const { buildPermissions } = require('../config/permissions');
const logger = require('../config/logger');
const User = require('../models/User.model');
const Customer = require('../models/Customer.model');
const Lead = require('../models/Lead.model');
const Product = require('../models/Product.model');
const Quotation = require('../models/Quotation.model');
const FollowUp = require('../models/FollowUp.model');
const { seedInitialAdmin } = require('./adminSeeder');
const { seedCompanySettings } = require('./settingsSeeder');
const { calculateQuotationTotals } = require('../utils/quotationCalculator');
const { addDays } = require('../utils/dateHelper');

/**
 * Seeds realistic sample data for QA/demo testing without overwriting existing records.
 */
const seedDevSampleData = async () => {
  const { user: adminUser } = await seedInitialAdmin();
  await seedCompanySettings();

  let salesUser = await User.findOne({ email: 'sales.demo@mechtech.local' });
  if (!salesUser) {
    salesUser = await User.create({
      name: 'Rajesh Kumar',
      email: 'sales.demo@mechtech.local',
      phone: '9825012345',
      designation: 'Senior Sales Executive',
      password: 'SalesDemo@123',
      role: USER_ROLES.EMPLOYEE,
      permissions: buildPermissions({}, false),
      createdBy: adminUser._id,
    });
  }

  let product = await Product.findOne({ productCode: 'MTE-SHEAR-2500' });
  if (!product) {
    product = await Product.create({
      productName: 'Hydraulic Shearing Machine (2500 x 6mm)',
      productCode: 'MTE-SHEAR-2500',
      hsnCode: '8462',
      category: 'Sheet Metal Machinery',
      description: 'Heavy-duty hydraulic guillotine shearing machine with NC back gauge.',
      technicalSpecs: [
        { label: 'Max Cutting Thickness', value: '6', unit: 'mm' },
        { label: 'Max Cutting Width', value: '2500', unit: 'mm' },
        { label: 'Main Motor Power', value: '7.5', unit: 'HP' },
      ],
      unitPrice: 425000,
      unit: 'Nos',
      gstRate: 18,
      createdBy: adminUser._id,
    });
  }

  let lead = await Lead.findOne({ leadCode: 'LEAD-DEMO-01' });
  if (!lead) {
    lead = await Lead.create({
      leadCode: 'LEAD-DEMO-01',
      companyName: 'Shakti Precision Engineers',
      contactPersonName: 'Nitin Patel',
      mobile: '9898012345',
      email: 'nitin@shaktiprecision.example',
      source: 'Trade Exhibition',
      requirementSummary: 'Looking for 6mm x 2500mm hydraulic shearing machine',
      estimatedValue: 500000,
      category: LEAD_CATEGORIES.HOT,
      categoryHistory: [
        {
          fromCategory: null,
          toCategory: LEAD_CATEGORIES.HOT,
          reason: 'Demo lead seeded',
          changedBy: adminUser._id,
        },
      ],
      assignedTo: salesUser._id,
      createdBy: adminUser._id,
    });
  }

  let customer = await Customer.findOne({ customerCode: 'CUST-DEMO-01' });
  if (!customer) {
    customer = await Customer.create({
      customerCode: 'CUST-DEMO-01',
      companyName: 'Shakti Precision Engineers',
      contactPersonName: 'Nitin Patel',
      mobile: '9898012345',
      email: 'nitin@shaktiprecision.example',
      address: {
        line1: 'Plot 45, Phase II, Vatva GIDC',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '382445',
      },
      businessDetails: {
        gstin: '24AAAAA1234A1Z5',
        industry: 'Metal Fabrication',
      },
      assignedTo: salesUser._id,
      sourceLeadId: lead._id,
      createdBy: adminUser._id,
    });
  }

  let quotation = await Quotation.findOne({ quotationNumber: 'MTE/QTN/DEMO/0001' });
  if (!quotation) {
    const calculated = calculateQuotationTotals({
      items: [
        {
          productId: product._id,
          productName: product.productName,
          productCode: product.productCode,
          hsnCode: product.hsnCode,
          description: product.description,
          technicalSpecs: product.technicalSpecs,
          quantity: 1,
          unit: product.unit,
          unitPrice: product.unitPrice,
          gstRate: product.gstRate,
        },
      ],
    });

    quotation = await Quotation.create({
      quotationGroupId: new mongoose.Types.ObjectId(),
      baseQuotationNumber: 'MTE/QTN/DEMO/0001',
      revisionNumber: 0,
      quotationNumber: 'MTE/QTN/DEMO/0001',
      isLatestRevision: true,
      customerId: customer._id,
      leadId: lead._id,
      customerSnapshot: {
        companyName: customer.companyName,
        contactPersonName: customer.contactPersonName,
        mobile: customer.mobile,
        email: customer.email,
        address: 'Plot 45, Phase II, Vatva GIDC, Ahmedabad, Gujarat, 382445',
        gstin: customer.businessDetails.gstin,
      },
      quotationDate: new Date(),
      validityDate: addDays(new Date(), 30),
      ...calculated,
      status: QUOTATION_STATUSES.SENT,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: QUOTATION_STATUSES.SENT,
          remarks: 'Demo quotation seeded',
          changedBy: salesUser._id,
        },
      ],
      assignedTo: salesUser._id,
      createdBy: salesUser._id,
    });

    await FollowUp.create({
      customerId: customer._id,
      quotationId: quotation._id,
      leadId: lead._id,
      assignedTo: salesUser._id,
      createdBy: salesUser._id,
      scheduledDate: addDays(new Date(), 2),
      purpose: 'Follow up on hydraulic shearing machine quotation',
      priority: FOLLOW_UP_PRIORITIES.HIGH,
    });
  }

  logger.info('Development sample dataset seeded cleanly');
};

if (require.main === module) {
  (async () => {
    try {
      validateEnv();
      await connectDB();
      await seedDevSampleData();
      console.log('Development sample dataset seeded successfully.');
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      logger.error('Sample data seeder failed', { error: error.message });
      console.error('Sample data seeder failed:', error.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { seedDevSampleData };

