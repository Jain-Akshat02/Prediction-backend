const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const createAuthToken = (user, role) =>
  jwt.sign(
    { userId: user._id, role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

const registerAccount = (role) => async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      contactNumber,
      sector,
      departmentName,
      institutionName,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const normalizedSector = sector ? sector.trim() : null;
    if (normalizedSector && !['Govt', 'Private'].includes(normalizedSector)) {
      return res.status(400).json({ message: 'Sector must be either Govt or Private' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      contactNumber: contactNumber?.trim() || null,
      sector: normalizedSector,
      departmentName: departmentName?.trim() || null,
      institutionName: institutionName?.trim() || null,
      role,
      isAdmin: role === 'team',
    });

    await user.save();

    const userRole = user.getRole();
    const token = createAuthToken(user, userRole);

    res.status(201).json({
      token,
      role: userRole,
      isAdmin: user.isAdmin,
      name: user.name,
      message: 'Registration successful',
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

const handleLogin = (expectedRole = null) => async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const role = user.getRole();
    if (expectedRole && role !== expectedRole) {
      return res.status(403).json({
        message: `This account is not authorized for the ${expectedRole} portal.`,
      });
    }

    const token = createAuthToken(user, role);

    res.json({
      token,
      role,
      isAdmin: user.isAdmin,
      name: user.name,
      message: 'Login successful',
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Registration routes
router.post('/register', registerAccount('user'));
router.post('/register/user', registerAccount('user'));
router.post('/register/team', registerAccount('team'));

// Login routes
router.post('/login', handleLogin());
router.post('/login/user', handleLogin('user'));
router.post('/login/team', handleLogin('team'));
router.post('/login/admin', handleLogin('admin'));

module.exports = router;
