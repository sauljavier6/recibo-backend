import { getNetSuiteConnection } from "../../config/odbc";

type JsonValue =
    | string
    | number
    | boolean
    | null
    | JsonValue[]
    | { [key: string]: JsonValue };

export const getProductByUpc = async (req: any, res: any) => {
    try {
        const { upc } = req.params;

        if (!upc) {
            return res.status(400).json({ error: "Debe enviar el upc" });
        }

        const conn = await getNetSuiteConnection();

        const query = `
      SELECT Top 1
        i.id AS item_id,
        BUILTIN.DF(i.displayname) AS item_name,
        i.itemid AS sku,
        i.upccode AS upc
      FROM item i
      WHERE i.upccode = ?
    `;

        const result = await conn.query(query, [upc]) as any[];

        if (!result || result.length === 0) {
            return res.json({ data: null });
        }

        const row = result[0] as any;

        const product = {
            item_id: row.item_id?.toString(),
            item_name: row.item_name, // 👈 importante (alias para Flutter)
            sku: row.sku,
            upc: row.upc,
        };

        return res.json({ data: product });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error al buscar producto por UPC" });
    }
};

export const mapCitadelToProducts = async (req: any, res: any) => {
    try {
        const { lines } = req.body;

        if (!lines || !Array.isArray(lines)) {
            return res.status(400).json({ error: "Debe enviar lines[]" });
        }

        const conn = await getNetSuiteConnection();

        /// 🔥 normalizar item_id (quitar ceros a la izquierda)
        const normalize = (id: string) => id?.replace(/^0+/, '');

        const codes = lines.map((l: any) => normalize(l.item_id));

        const placeholders = codes.map(() => "?").join(",");

        const query = `
            SELECT
                i.id AS item_id,
                BUILTIN.DF(i.displayname) AS item_name,
                i.upccode AS upc,
                i.itemid AS sku,
                i.custitem_nso_codigo_citadel AS citadel_code
            FROM item i
            WHERE i.custitem_nso_codigo_citadel IN (${placeholders})
        `;

        const result = await conn.query(query, codes) as any[];

        /// 🔥 indexar por código citadel (más correcto que sku)
        const map = new Map<string, any>();

        for (const r of result) {
            map.set(r.citadel_code, {
                item_id: r.item_id?.toString(),
                item_name: r.item_name,
                upc: r.upc,
            });
        }

        /// 🔥 construir respuesta final
        const processed = lines.map((line: any) => {
            const normalizedCode = normalize(line.item_id);

            const product = map.get(normalizedCode);

            return {
                code: line.item_id,
                item_id: product?.item_id ?? null,
                item_name: product?.item_name ?? "NO ENCONTRADO",
                upc: product?.upc ?? null,
                qty: Number(line.qty) || 0,
            };
        });

        return res.json({ data: processed });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error procesando archivo" });
    }
};

export const getOrderWithByInvoiceTranid = async (req: any, res: any) => {
    console.log('entrooo al upc')
    try {
        const { tranid } = req.query;

        if (!tranid) {
            return res.status(400).json({ error: "Debe enviar el tranid" });
        }

        const conn = await getNetSuiteConnection();

        // 🔹 1. Obtener createdfrom (PO internal id) desde la factura
        const invoiceQuery = `
            SELECT
                tl.createdfrom AS createdfrom
            FROM transaction f
            INNER JOIN transactionline tl
                ON tl.transaction = f.id
                AND tl.mainline = 'T'
            WHERE f.type = 'VendBill'
            AND f.tranid = ?
        `;

        const invoiceResult = (await conn.query(invoiceQuery, [tranid])) as any[];

        if (!invoiceResult || invoiceResult.length === 0 || !invoiceResult[0].createdfrom) {
            return res.json({
                data: [],
                message: "No se encontró la factura o no tiene OC relacionada",
            });
        }

        const rawPoId = invoiceResult[0].createdfrom;

        const poId =
            typeof rawPoId === 'bigint'
                ? rawPoId.toString()
                : rawPoId;

        // 🔹 2. Obtener líneas de la OC
        const poQuery = `
            SELECT
                t.id,
                t.tranid,
                t.number,
                t.trandate,
                t.duedate,
                BUILTIN.DF(t.entity) AS Proveedor,
                BUILTIN.DF(t.currency) AS currency,
                t.foreigntotal,
                t.custbody_print_subtotal,
                t.custbody_print_taxtotal,
                t.custbody_print_total,
                BUILTIN.DF(t.status) AS status,
                BUILTIN.DF(t.location) AS location,
                t.memo, 
                t.custbody_orden_compra,
                t.custbody_cfdi_fecha_orden_compra,
                tl.item AS item_id,
                BUILTIN.DF(i.displayname) AS item_name,
                tl.quantity AS qty,
                tl.custcol_nso_codigo_upc AS upc
            FROM transaction t

            INNER JOIN transactionline tl
                ON tl.transaction = t.id
                AND tl.mainline = 'F'
                AND tl.taxline = 'F'
                AND tl.item IS NOT NULL

            LEFT JOIN item i
                ON i.id = tl.item

            WHERE t.type = 'PurchOrd'
            --AND tl.custcol_nso_codigo_upc NOT LIKE '%IEPS%'
            AND t.id = ?
        `;

        const poResult = await conn.query(poQuery, [poId]);

        // 🔹 Clean BigInt
        const cleanBigInt = (obj: any): any => {
            if (Array.isArray(obj)) {
                return obj.map(cleanBigInt);
            } else if (obj && typeof obj === 'object') {
                const newObj: any = {};
                for (const key in obj) {
                    const value = obj[key];
                    if (typeof value === 'bigint') {
                        newObj[key] = value.toString();
                    } else if (typeof value === 'object') {
                        newObj[key] = cleanBigInt(value);
                    } else {
                        newObj[key] = value;
                    }
                }
                return newObj;
            }
            return obj;
        };

        // 🔹 Respuesta final: SOLO líneas de PO

        return res.json(cleanBigInt(poResult));

    } catch (err) {
        console.error("❌ ERROR getOrderWithByInvoiceTranid:", err);

        return res.status(500).json({
            error: "Error al obtener la orden desde la factura",
        });
    }
};