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

module.exports = {
    authenticateToken,
    authorizeAdmin
};
Volume in drive C has no label.
 Volume Serial Number is 0C34-CB9F

 Directory of C:\Windows\System32\smart-booking-api


 Directory of \\.

