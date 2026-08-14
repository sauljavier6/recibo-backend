// src/routes/authRoutes.ts
import express from 'express';
import { getOrdenByTranid, getOrdenes, getOrderWithLinesByTranid, postDataRecepcion } from '../../controllers/ordenes/OrdenesController';

const router = express.Router();

router.get('/', getOrdenes);
router.get('/bytranid', getOrdenByTranid);
router.get('/withlines', getOrderWithLinesByTranid);
router.post('/', postDataRecepcion);

export default router;