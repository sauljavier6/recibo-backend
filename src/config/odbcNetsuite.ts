// src/config/netsuite.ts

import odbc from 'odbc';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = `
Driver={NetSuite Drivers 64bit};
AccountID=${process.env.NS_ACCOUNT_ID};
RoleID=${process.env.NS_ROLE_ID};
UID=${process.env.NS_USER};
PWD=${process.env.NS_PASSWORD};
Server=${process.env.NS_SERVER};
Port=1708;
Encrypted=1;
`;

export async function getNetSuiteConnection() {

  try {

    const connection = await odbc.connect(connectionString);

    console.log("✅ Conectado a NetSuite vía ODBC");

    return connection;

  } catch (error) {

    console.error("❌ Error conectando a NetSuite:", error);
    throw error;

  }

}