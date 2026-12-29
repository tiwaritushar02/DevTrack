const Organisation = require('../models/organisationModel');

const { validName } = require("../utils/accountValidation");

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

        if (updates.name !== undefined) {
            if (!validName(updates.name)) {
                return res.status(400).json({ message: "Invalid organisation name" });
            }
            updates.name = updates.name.trim();
            if (await Organisation.nameTaken(updates.name, req.user.organisationId)) {
                return res.status(409).json({ message: "Organisation name already in use" });
            }
            updates.nameKey = updates.name.toLowerCase();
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

        if (error.code === 11000) {
            return res.status(409).json({ message: "Organisation name already in use" });
        }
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

module.exports = { getOrganisations, updateOrganisation };
