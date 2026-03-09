import { getNetSuiteConnection } from "../../config/odbcNetsuite";

export const getOrdenes = async (req: any, res: any) => {

  const conn = await getNetSuiteConnection();

  const result = await conn.query(`
    SELECT TOP 10
    id, tranid, entity
    FROM transaction
  `);

  console.log(result);

}