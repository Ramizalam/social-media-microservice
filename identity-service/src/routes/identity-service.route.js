const express = require("express");
const { registerUser } = require("../controllers/identity.controller");
const { loginUser } = require("../controllers/identity.controller");
const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);

module.exports = router;
