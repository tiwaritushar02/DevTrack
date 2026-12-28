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
const getOrganisations = async (req, res) => {

    try {

        const organisations = await Organisation.find({
            _id: req.user.organisationId
        });

        return res.status(200).json({
            message: "Organisations fetched successfully",
            organisations
        });

    } catch (error) {

        return res.status(500).json({
            message: "Error fetching organisations"
        });
    }
};

const updateOrganisation = async (req, res) => {

    try {

        if (req.params.id !== req.user.organisationId.toString()) {
            return res.status(404).json({
                message: "Organisation not found"
            });
        }

        const updates = {};

        const allowedFields = [
            "name",
            "description",
            "logo"
        ];

        for (const field of allowedFields) {

            if (req.body?.[field] !== undefined) {

                if (typeof req.body[field] !== "string") {
                    return res.status(400).json({
                        message: "Invalid organisation details"
                    });
                }

                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No valid fields provided"
            });
        }

        const organisation = await Organisation.findOneAndUpdate(
            {
                _id: req.user.organisationId
            },
            {
                $set: updates
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!organisation) {
            return res.status(404).json({
                message: "Organisation not found"
            });
        }

        return res.status(200).json({
            message: "Organisation updated successfully",
            organisation
        });

    } catch (error) {

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid organisation details"
            });
        }

        return res.status(500).json({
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
