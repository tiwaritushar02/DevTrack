const bcrypt = require('bcryptjs');

const hashPassword = async (password) => {
    if(typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, "utf8") > 72){ 
        throw new Error('Invalid password');
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    return hashedPassword;
};
const comparePassword = async (password, hashedPassword) => {
    if(typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, "utf8") > 72){ 
        throw new Error('Invalid password');
    }
    return await bcrypt.compare(password, hashedPassword);
};

module.exports = {
    hashPassword,
    comparePassword
};