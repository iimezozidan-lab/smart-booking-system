require('dotenv').config();

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');


function authenticateToken(req, res, next) {

    const authHeader = req.headers['authorization'];

    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {

        return res.status(401).json({
            error: 'Access Denied'
        });

    }

    jwt.verify(
        token,
        process.env.JWT_SECRET,
        (err, user) => {

            if (err) {

                return res.status(403).json({
                    error: 'Invalid Token'
                });

            }

            req.user = user;

            next();

        }
    );

}

function authorizeAdmin(req, res, next) {

    if (req.user.role !== 'admin') {

        return res.status(403).json({
            error: 'Admin Access Only'
        });

    }

    next();

}

const { Pool } = require('pg');

const app = express();

app.use(express.json());

const pool = new Pool({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

app.get('/', (req, res) => {
    res.send('Smart Booking API Running');
});

app.get('/customers', async (req, res) => {
    try {

        const result = await pool.query(
            'SELECT * FROM customers'
        );

        res.json(result.rows);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});

app.post('/customers', async (req, res) => {

    try {

        const { name, phone, email } = req.body;

        const result = await pool.query(
            `INSERT INTO customers
            (name, phone, email, created_at)
            VALUES ($1, $2, $3, NOW())
            RETURNING *`,
            [name, phone, email]
        );

        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});

app.get('/services', async (req, res) => {

    try {

        const result = await pool.query(
            'SELECT * FROM services'
        );

        res.json(result.rows);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});

app.post('/services', async (req, res) => {

    try {

        const {
            service_name,
            price,
            duration
        } = req.body;

        const result = await pool.query(
            `INSERT INTO services
            (service_name, price, duration)
            VALUES ($1, $2, $3)
            RETURNING *`,
            [service_name, price, duration]
        );

        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});

app.get('/bookings', async (req, res) => {

    try {

        const result = await pool.query(`
SELECT
bookings.id,
customers.name,
services.service_name,
bookings.booking_date,
bookings.status

FROM bookings

INNER JOIN customers
ON bookings.customer_id = customers.id

INNER JOIN services
ON bookings.service_id = services.id
`);

        res.json(result.rows);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});

app.post('/bookings', async (req, res) => {

    try {

        const {
            customer_id,
            service_id,
            status
        } = req.body;

        const result = await pool.query(
            `INSERT INTO bookings
            (customer_id, service_id, booking_date, status)
            VALUES ($1, $2, NOW(), $3)
            RETURNING *`,
            [customer_id, service_id, status]
        );

        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});

app.put('/bookings/:id', async (req, res) => {

    try {

        const id = req.params.id;
        const { status } = req.body;

        const result = await pool.query(
            `UPDATE bookings
             SET status = $1
             WHERE id = $2
             RETURNING *`,
            [status, id]
        );

        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});

app.delete(
    '/bookings/:id',
    authenticateToken,
    authorizeAdmin,
    async (req, res) => {

    try {

        const id = req.params.id;

        await pool.query(
            `DELETE FROM bookings
             WHERE id = $1`,
            [id]
        );

        res.json({
            message: 'Booking Deleted'
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Database Error'
        });

    }
});
app.get('/dashboard', authenticateToken, async (req, res) => {

    try {

        const customers = await pool.query(
            'SELECT COUNT(*) FROM customers'
        );

        const services = await pool.query(
            'SELECT COUNT(*) FROM services'
        );

        const bookings = await pool.query(
            'SELECT COUNT(*) FROM bookings'
        );

        res.json({
            total_customers: customers.rows[0].count,
            total_services: services.rows[0].count,
            total_bookings: bookings.rows[0].count
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Dashboard Error'
        });

    }

});
app.get('/health', (req, res) => {

    res.json({
        status: 'OK',
        project: 'Smart Booking API',
        version: '1.0'
    });

});

app.post('/register', async (req, res) => {

    try {

        const { username, email, password } = req.body;

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = await pool.query(
            `INSERT INTO users
            (username, email, password)
            VALUES ($1, $2, $3)
            RETURNING id, username, email`,
            [username, email, hashedPassword]
        );

        res.json(result.rows[0]);

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Register Error'
        });

    }

});

app.post('/login', async (req, res) => {

    try {

        const { email, password } = req.body;

        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {

            return res.status(401).json({
                error: 'User Not Found'
            });

        }

        const user = result.rows[0];

        const validPassword = await bcrypt.compare(
            password,
            user.password
        );

        if (!validPassword) {

            return res.status(401).json({
                error: 'Invalid Password'
            });

        }

        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '24h'
            }
        );

        res.json({
            token
        });

    } catch (err) {

        console.error(err);

        res.status(500).json({
            error: 'Login Error'
        });

    }

});
app.listen(3000, () => {
    console.log('Server running on port 3000');
});