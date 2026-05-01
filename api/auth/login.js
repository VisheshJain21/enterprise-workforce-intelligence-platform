const { setCORS, createJWT, USERS } = require('../_lib');

module.exports = async (req, res) => {
    setCORS(req, res);
    if (req.method === 'OPTIONS') return res.status(200).end();
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    const { email, password } = req.body || {};
    const user = USERS.find(u => u.email === email && u.password === password);
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });

    const token = createJWT({ id: user.id, name: user.name, email: user.email, role: user.role });
    return res.status(200).json({
        message: 'Login successful',
        token,
        user: { name: user.name, role: user.role }
    });
};
