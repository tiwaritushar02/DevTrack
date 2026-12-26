const Organisation = require('../models/organisationModel');

// Create a new organisation
const createOrganisation = async (req, res) => {
    try {
        const {name, description, logo}= req.body;
        const organisation = await Organisation.create({name, description, logo});
    res.status(201).json({
    message: "Organisation created successfully",
    organisation
    });
} catch (error) {
    res.status(500).json({
        message: "Error creating organisation",
        error: error.message
    });
}
};

// get all organisations
const getOrganisations = async(req, res) => {
    try{
        const organisations =  await Organisation.find();
        res.status(200).json({
            message: "Organisations fetched successfully",
            organisations
        });
    } catch(error){
        res.status(500).json({
            message: "Error fetching organisations",
            error: error.message
        });
    }
}; 

const updateOrganisation = async (req, res) => {
    try {
        const {id} = req.params;
        const {name, description, logo} = req.body;
        const organisation = await Organisation.findByIdAndUpdate(
            id, 
            {name, description, logo},
            {new: true},
            {runValidators: true}
        );
        if(!organisation){
            return res.status(404).json({
                message: "Organisation not found"
            });
        }
        res.status(200).json({
            message: "Organisation updated successfully",
            organisation
        });             
    }catch (error) {
        res.status(
            error.name === "CastError" ||
            error.name === "ValidationError" ? 400 : 500
        ).json({
            message: "Error updating organisation"
        });
    }
};
const deleteOrganisation = async (req, res) => {
    try {
        const { id } = req.params;
        const organisation = await Organisation.findByIdAndDelete(id);
        if (!organisation) {
            return res.status(404).json({
                message: "Organisation not found"
            });
        }
        res.status(200).json({
            message: "Organisation deleted successfully"
        });
    } catch (error) {
        res.status(error.name === "CastError" ? 400 : 500).json({
            message: "Error deleting organisation"
        });
    }
};
module.exports={createOrganisation, getOrganisations, updateOrganisation, deleteOrganisation};
