// src/routes/authRoutes.ts
import express from 'express';
import { getOrdenes } from '../../controllers/ordenes/OrdenesController';

const router = express.Router();

router.get('/ordenes', getOrdenes);

export default router;