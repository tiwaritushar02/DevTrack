const mongoose = require("mongoose");

const organisationSchema = new mongoose.Schema({
    nameKey: { type: String, unique: true, sparse: true, select: false },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    description: {
        type: String,
        default: "",
    },
    logo: {
        type: String,
        default: "",
    }
}, { timestamps: true });

// Older organisations have no nameKey. Leave those records untouched.
organisationSchema.statics.nameTaken = function (name, excludeId) {
    const filter = { name };
    if (excludeId) filter._id = { $ne: excludeId };
    return this.exists(filter).collation({ locale: "en", strength: 2 });
};

module.exports = mongoose.model("Organisation", organisationSchema);
