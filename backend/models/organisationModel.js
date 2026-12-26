const monogoose = require("mongoose");

const organisationSchema = new monogoose.Schema({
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
    },
{
    timestamps: true,
});
 
module.exports=monogoose.model("Organisation", organisationSchema);
