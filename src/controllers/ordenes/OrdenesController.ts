import { getNetSuiteConnection } from "../../config/odbc";
import { Agent, fetch } from "undici";

import Order from "../../models/Order";
import OrderLine from "../../models/OrderLine";
import sequelizeFP from "../../config/database";

export const getOrdenes = async (req: any, res: any) => {
  const limit = parseInt(req.query.limit) || 10;
  try {
    const conn = await getNetSuiteConnection();

    const query = `
    SELECT TOP ${limit}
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

        -- Total de líneas de productos
        (
            SELECT COUNT(*)
            FROM transactionline tl
            WHERE tl.transaction = t.id
            AND tl.mainline = 'F'
            AND tl.taxline = 'F'
            AND tl.item IS NOT NULL
        ) AS skus,

        -- Cantidad total pedida
        (
            SELECT SUM(quantity)
            FROM transactionline tl
            WHERE tl.transaction = t.id
            AND tl.mainline = 'F'
            AND tl.taxline = 'F'
            AND tl.item IS NOT NULL
        ) AS qty_total

    FROM transaction t
    WHERE t.type = 'PurchOrd'
    ORDER BY t.trandate DESC
    `;

    const result = await conn.query(query);

    // 🔹 Convierte automáticamente todos los BigInt a string
    const data = result.map((row: any) => {
      const newRow: any = {};
      for (const key in row) {
        const value = row[key];
        if (typeof value === 'bigint') {
          newRow[key] = value.toString();
        } else {
          newRow[key] = value;
        }
      }
      return newRow;
    });

    res.json({
      data
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener órdenes" });
  }
};

const citadelAgent = new Agent({
  connect: {
    rejectUnauthorized: false,
  },
});

export const getOrderWithLinesByTranid = async (
  req: any,
  res: any,
) => {
  const controller = new AbortController();

  try {
    const { tranid } = req.query;

    if (!tranid) {
      return res.status(400).json({
        error: "Debe enviar el tranid",
      });
    }

    const apiUrl = process.env.CITADEL_API_URL;
    const apiKey = process.env.CITADEL_API_KEY;

    if (!apiUrl || !apiKey) {
      return res.status(500).json({
        error: "Falta configurar CITADEL_API_URL o CITADEL_API_KEY",
      });
    }

    const normalizedTranid = String(tranid).trim();

    const url =
      `${apiUrl}/recepcion/oc/` +
      encodeURIComponent(normalizedTranid);

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-API-Key": apiKey,
        Accept: "application/json",
      },
      signal: controller.signal,
      dispatcher: citadelAgent,
    });

    const text = await response.text();

    let remoteData: any;

    try {
      remoteData = text ? JSON.parse(text) : null;
    } catch {
      remoteData = text;
    }

    if (!response.ok) {
      console.error(
        "Error Citadel:",
        response.status,
        remoteData,
      );

      return res.status(502).json({
        error:
          remoteData?.message ??
          remoteData?.error ??
          `Citadel respondió HTTP ${response.status}`,
      });
    }

    return res.json(remoteData);
  } catch (error: any) {
    if (error?.name === "AbortError") {
      return res.status(504).json({
        error: "Citadel tardó demasiado en responder",
      });
    }

    console.error("Error completo Citadel:", error);
    console.error("Causa Citadel:", error?.cause);

    return res.status(500).json({
      error: "Error al obtener órdenes",
      detail:
        error?.cause?.message ??
        error?.message ??
        "Error desconocido",
    });
  } finally {

  }
};

export const getOrdenByTranid = async (
  req: any,
  res: any
) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const { tranid } = req.query;

    if (!tranid) {
      return res.status(400).json({
        error: "Debe enviar el tranid",
      });
    }

    const apiUrl = process.env.CITADEL_API_URL;
    const apiKey = process.env.CITADEL_API_KEY;

    if (!apiUrl || !apiKey) {
      return res.status(500).json({
        error: "Falta configurar CITADEL_API_URL o CITADEL_API_KEY",
      });
    }

    const normalizedTranid = String(tranid).trim();

    const url =
      `${apiUrl}/recepcion/oc/` +
      encodeURIComponent(normalizedTranid);

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "X-API-Key": apiKey,
        Accept: "application/json",
      },
      signal: controller.signal,
      dispatcher: citadelAgent,
    });

    const text = await response.text();

    let remoteData: any;

    try {
      remoteData = text ? JSON.parse(text) : null;
    } catch {
      remoteData = text;
    }

    if (!response.ok) {
      console.error(
        "Error Citadel:",
        response.status,
        remoteData
      );

      if (response.status === 404) {
        return res.json({ data: [] });
      }

      return res.status(502).json({
        error:
          remoteData?.message ??
          remoteData?.error ??
          `Citadel respondió HTTP ${response.status}`,
      });
    }

    if (!remoteData?.encabezado) {
      return res.json({ data: [] });
    }

    const encabezado = remoteData.encabezado;
    const lineas = Array.isArray(remoteData.lineas)
      ? remoteData.lineas
      : [];

    const orderData = {
      id: encabezado.idOcRaw?.toString() ?? null,

      tranid:
        encabezado.ordenCompra ??
        normalizedTranid,

      number:
        encabezado.ordenCompra ??
        normalizedTranid,

      trandate: null,
      duedate: null,

      Proveedor: null,
      currency: null,

      foreigntotal: null,
      custbody_print_subtotal: null,
      custbody_print_taxtotal: null,
      custbody_print_total: null,

      status: encabezado.ocEstatus ?? null,

      location:
        lineas.length > 0
          ? lineas[0]?.tienda ?? null
          : null,

      memo: encabezado.mensajeBloqueo ?? null,

      custbody_orden_compra:
        encabezado.ordenCompra ??
        normalizedTranid,

      custbody_cfdi_fecha_orden_compra: null,

      skus:
        Number(encabezado.totalSkusOc ?? 0),

      qty_total: lineas.reduce(
        (total: number, line: any) =>
          total + Number(line.cantidadOrdenada ?? 0),
        0
      ),

      permiteRecepcion:
        encabezado.permiteRecepcion === true,

      totalSkusRecibidos:
        Number(encabezado.totalSkusRecibidos ?? 0),

      totalSkusOc:
        Number(encabezado.totalSkusOc ?? 0),

      numeroFactura:
        encabezado.numeroFactura ?? null,

      estatusFactura:
        encabezado.estatusFactura ?? null,

      ocEstatusCodigo:
        encabezado.ocEstatusCodigo ?? null,

      version:
        Number(encabezado.version ?? 0),

      mensajeBloqueo:
        encabezado.mensajeBloqueo ?? null,
    };

    return res.json({
      data: [orderData],
    });
  } catch (error: any) {
    if (error?.name === "AbortError") {
      return res.status(504).json({
        error: "Citadel tardó demasiado en responder",
      });
    }

    console.error(
      "Error consultando endpoint Citadel:",
      error?.cause?.code,
      error?.cause?.message ?? error.message
    );

    return res.status(500).json({
      error: "Error al obtener órdenes",
    });
  } finally {
    clearTimeout(timeout);
  }
};

export const postDataRecepcion1 = async (req: any, res: any) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const data = req.body;

    if (!data || typeof data !== "object") {
      return res.status(400).json({
        success: false,
        error: "El cuerpo de la recepción no es válido",
      });
    }

    const apiUrl = process.env.CITADEL_API_URL;
    const apiKey = process.env.CITADEL_API_KEY;

    if (!apiUrl || !apiKey) {
      return res.status(500).json({
        success: false,
        error: "Falta configurar CITADEL_API_URL o CITADEL_API_KEY",
      });
    }

    console.log("Enviando recepción:", {
      ordenCompra:
        data.orden_compra ??
        data.ordenCompra ??
        null,
      lineas: Array.isArray(data.lineas)
        ? data.lineas.length
        : 0,
    });

    const url = `${apiUrl}/recepcion`;

    const citadelResponse = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-API-Key": apiKey,
      },
      body: JSON.stringify(data),
      signal: controller.signal,
      dispatcher: citadelAgent,
    });

    const responseText = await citadelResponse.text();

    let citadelData: any = null;

    if (responseText) {
      try {
        citadelData = JSON.parse(responseText);
      } catch {
        citadelData = {
          message: responseText,
        };
      }
    }

    if (!citadelResponse.ok) {
      console.error("Citadel rechazó la recepción:", {
        status: citadelResponse.status,
        response: citadelData,
      });

      return res.status(502).json({
        success: false,
        error:
          citadelData?.error ??
          citadelData?.message ??
          `Citadel respondió con estatus ${citadelResponse.status}`,
        status: citadelResponse.status,
      });
    }

    return res.status(200).json({
      success: true,
      data: citadelData,
    });
  } catch (error: any) {
    if (error?.name === "AbortError") {
      return res.status(504).json({
        success: false,
        error: "Citadel tardó demasiado en responder",
      });
    }

    console.error(
      "Error enviando recepción a Citadel:",
      error?.cause?.code,
      error?.cause?.message ??
        error?.message ??
        "Error desconocido",
    );

    return res.status(500).json({
      success: false,
      error: "Error al enviar la recepción a Citadel",
      detail:
        error?.cause?.message ??
        error?.message ??
        "Error desconocido",
    });
  } finally {
    clearTimeout(timeout);
  }
};

export const postDataRecepcion = async (req: any, res: any) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    const data = req.body;

    if (!data || typeof data !== "object") {
      return res.status(400).json({
        success: false,
        error: "El cuerpo de la recepción no es válido",
      });
    }

    const apiUrl = process.env.CITADEL_API_URL;
    const apiKey = process.env.CITADEL_API_KEY;

    if (!apiUrl || !apiKey) {
      return res.status(500).json({
        success: false,
        error: "Falta configurar CITADEL_API_URL o CITADEL_API_KEY",
      });
    }

    const ordenCompra =
      data.orden_compra ??
      data.ordenCompra ??
      null;

    const lineas = Array.isArray(data.lineas)
      ? data.lineas
      : [];

    if (!ordenCompra) {
      return res.status(400).json({
        success: false,
        error: "Debe enviar la orden de compra",
      });
    }

    if (lineas.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Debe enviar al menos una línea",
      });
    }

    console.log("Enviando recepción:", {
      ordenCompra,
      lineas: lineas.length,
    });

    const url = `${apiUrl}/recepcion/oc`;

    console.log('url', url)

    const citadelResponse = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-API-Key": apiKey,
      },
      body: JSON.stringify(data),
      signal: controller.signal,
      dispatcher: citadelAgent,
    });

    const responseText = await citadelResponse.text();

    console.log('responseText', responseText)

    let citadelData: any = null;

    if (responseText) {
      try {
        citadelData = JSON.parse(responseText);
      } catch {
        citadelData = {
          message: responseText,
        };
      }
    }

    if (!citadelResponse.ok) {
      console.error("Citadel rechazó la recepción:", {
        status: citadelResponse.status,
        response: citadelData,
      });

      return res.status(502).json({
        success: false,
        error:
          citadelData?.error ??
          citadelData?.message ??
          `Citadel respondió con estatus ${citadelResponse.status}`,
        status: citadelResponse.status,
      });
    }

    /*
     * Citadel respondió correctamente.
     * Guardamos encabezado y líneas localmente.
     */
    const transaction = await sequelizeFP.transaction();

    try {
      const totalQuantity = lineas.reduce(
        (total: number, line: any) => {
          const quantityReceived = Number(
            line.cantidad_recibida ??
            line.cantidadRecibida ??
            line.quantity_received ??
            line.quantity ??
            0,
          );

          return total + quantityReceived;
        },
        0,
      );

      const order = await Order.create(
        {
          CitadelOrderId:
            data.id_oc_raw ??
            data.idOcRaw ??
            citadelData?.idOcRaw ??
            citadelData?.idOrden ??
            null,

          PurchaseOrder: String(ordenCompra),

          StatusCode:
            citadelData?.ocEstatusCodigo ??
            citadelData?.statusCode ??
            "ENVIADA",

          Status:
            citadelData?.ocEstatus ??
            citadelData?.status ??
            "Enviada a Citadel",

          InvoiceId:
            data.id_factura ??
            data.idFactura ??
            citadelData?.idFactura ??
            null,

          InvoiceNumber:
            data.numero_factura ??
            data.numeroFactura ??
            citadelData?.numeroFactura ??
            null,

          InvoiceStatus:
            citadelData?.estatusFactura ??
            citadelData?.invoiceStatus ??
            null,

          Version: Number(
            data.version ??
            citadelData?.version ??
            1,
          ),

          TotalSkusReceived: lineas.length,

          TotalSkusOrder: Number(
            data.total_skus_oc ??
            data.totalSkusOc ??
            lineas.length,
          ),

          TotalQuantity: totalQuantity,

          Store:
            data.tienda ??
            data.store ??
            lineas[0]?.tienda ??
            lineas[0]?.store ??
            null,

          AllowReceiving:
            citadelData?.permiteRecepcion ??
            true,

          BlockingMessage:
            citadelData?.mensajeBloqueo ??
            null,

          Payload: JSON.stringify({
            request: data,
            citadelResponse: citadelData,
          }),

          SentToCitadel: true,
          SentToCitadelDate: new Date(),
          SyncDate: new Date(),
        },
        {
          transaction,
        },
      );

      const linesToSave = lineas.map((line: any) => {
        const quantityOrdered = Number(
          line.cantidad_ordenada ??
          line.cantidadOrdenada ??
          line.quantity_ordered ??
          line.qty ??
          0,
        );

        const quantityReceived = Number(
          line.cantidad_recibida ??
          line.cantidadRecibida ??
          line.quantity_received ??
          line.quantity ??
          0,
        );

        const difference =
          quantityOrdered - quantityReceived;

        let trafficLight = "FALTANTE";

        if (quantityReceived === quantityOrdered) {
          trafficLight = "COMPLETO";
        } else if (quantityReceived > quantityOrdered) {
          trafficLight = "EXCEDENTE";
        }

        return {
          ID_Order: order.ID_Order,

          CitadelLineId:
            line.id_oc_raw_linea ??
            line.idOcRawLinea ??
            line.citadelLineId ??
            null,

          ItemCode: String(
            line.codigo_citadel ??
            line.codigoCitadel ??
            line.item_id ??
            line.itemCode ??
            "",
          ),

          UPC: String(
            line.codigo_upc ??
            line.codigoUpc ??
            line.upc ??
            "",
          ),

          Description:
            line.descripcion ??
            line.description ??
            line.item_name ??
            "",

          QuantityOrdered: quantityOrdered,
          QuantityReceived: quantityReceived,
          Difference: difference,

          Price: Number(
            line.precio ??
            line.price ??
            0,
          ),

          Unit:
            line.unidad_medida ??
            line.unidadMedida ??
            line.unit ??
            "",

          Store:
            line.tienda ??
            line.store ??
            data.tienda ??
            data.store ??
            null,

          LineStatus:
            line.estatus_linea ??
            line.estatusLinea ??
            "Recibida",

          ReceiptStatus:
            line.estatus_recepcion ??
            line.estatusRecepcion ??
            "ENVIADA",

          TrafficLight:
            line.semaforo ??
            trafficLight,

          Observations:
            line.observaciones ??
            line.observations ??
            null,

          Payload: JSON.stringify(line),

          LastUpdate: new Date(),
        };
      });

      await OrderLine.bulkCreate(linesToSave, {
        transaction,
        validate: true,
      });

      await transaction.commit();

      console.log("Recepción guardada localmente:", {
        idOrder: order.ID_Order,
        ordenCompra,
        lineas: linesToSave.length,
      });

      return res.status(200).json({
        success: true,
        message: "Recepción enviada y guardada correctamente",
        data: citadelData,
        localData: {
          idOrder: order.ID_Order,
          ordenCompra,
          lineasGuardadas: linesToSave.length,
        },
      });
    } catch (databaseError: any) {
      await transaction.rollback();

      console.error(
        "Citadel recibió la información, pero falló el guardado local:",
        databaseError,
      );


      return res.status(500).json({
        success: false,
        sentToCitadel: true,
        savedLocally: false,
        error:
          "Citadel recibió la recepción, pero no fue posible guardarla localmente",
        detail:
          databaseError?.original?.message ??
          databaseError?.message ??
          "Error desconocido",
        data: citadelData,
      });
    }
  } catch (error: any) {
    if (error?.name === "AbortError") {
      return res.status(504).json({
        success: false,
        error: "Citadel tardó demasiado en responder",
      });
    }

    console.error(
      "Error enviando recepción a Citadel:",
      error?.cause?.code,
      error?.cause?.message ??
      error?.message ??
      "Error desconocido",
    );

    return res.status(500).json({
      success: false,
      error: "Error al enviar la recepción a Citadel",
      detail:
        error?.cause?.message ??
        error?.message ??
        "Error desconocido",
    });
  } finally {
    clearTimeout(timeout);
  }
};