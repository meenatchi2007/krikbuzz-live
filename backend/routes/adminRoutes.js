const express = require('express');
const { getAdminOverview } = require('../controllers/adminController');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/overview', requireAuth, requireAdmin, getAdminOverview);

module.exports = router;
