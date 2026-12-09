
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema.js";
import { Global, Module } from "@nestjs/common";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

// A 'token' is the name other classes use to ask Nest for the database.
export const DB = Symbol('DB');
export type DataBase = NodePgDatabase <typeof schema>;

@Global() // available everywhere without importing the DbModule agin
@Module({
    providers:[
        {
            provide: DB,
            useFactory: () : DataBase => {
                const pool = new Pool({connectionString: process.env.DATABASED_URL});
                return drizzle(pool, {schema});
            },

        },
    ],
    exports:[DB]
})
export class DbModule {}