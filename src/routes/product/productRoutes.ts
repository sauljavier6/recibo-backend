// src/routes/authRoutes.ts
import express from 'express';
import { getOrderWithByInvoiceTranid, getProductByUpc, mapCitadelToProducts } from '../../controllers/products/ProductsController';

const router = express.Router();


router.get('/oc', getOrderWithByInvoiceTranid);
router.post('/map', mapCitadelToProducts);
router.get('/upc/:upc', getProductByUpc);

export default router;