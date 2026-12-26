const express= require('express');
const router=express.Router();
const {createOrganisation, getOrganisations, updateOrganisation, deleteOrganisation}=require("../controllers/organisationController");

// Create a new organisation
router.post('/', createOrganisation);
router.get('/', getOrganisations);
router.patch("/:id", updateOrganisation);
router.delete("/:id", deleteOrganisation);

module.exports=router;