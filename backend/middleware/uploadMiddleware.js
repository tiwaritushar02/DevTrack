const multer = require("multer");

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 0
    }
}).single("screenshot");

const uploadScreenshot = (req, res, next) => {

    upload(req, res, (error) => {

        if (error) {
            return res.status(
                error.code === "LIMIT_FILE_SIZE" ? 413 : 400
            ).json({
                message: "Invalid upload or file exceeds 5 MB"
            });
        }

        next();
    });
};

module.exports = { uploadScreenshot };
