const monogoose = require('mongoose');  

const userSchema = new monogoose.Schema({
    organisationId: {
        type: monogoose.Schema.Types.ObjectId,
        ref: 'Organisation',
        required: true,
    },
    name: {
        type: String,
        required: true,
        trim: true,
    },
    email: {    
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    },
    password: {
        type: String,
        required: true,
    },
    role: {
        type: String,
        enum: ['admin', 'manager', 'developer', 'tester'],
        required: true,
    },
    designation:{
        type: String,
        default: "",
    },
    department:{    
    type: String,
    default: "",
    },
    profileImage: {
        type: String,
        default: "",
    },
    skills:{
        type: [String],
        default: []       
    },
    qualifications:{
        type: [String],
        default: []   
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    resetPasswordTokenHash: {
    type: String,
    select: false
},

resetPasswordExpiresAt: {
    type: Date,
    select: false
},

passwordResetRequestedAt: {
    type: Date,
    select: false
},

authVersion: {
    type: Number,
    default: 0
},
},
{
    timestamps: true,
});

module.exports = monogoose.model('User', userSchema);