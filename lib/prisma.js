// import { PrismaClient } from "@prisma/client";

// export const db = globalThis.prisma || new PrismaClient();

// if (process.env.NODE_ENV !== "production") {
//   globalThis.prisma = db;
// }

// // globalThis.prisma: This global variable ensures that the Prisma client instance is
// // reused across hot reloads during development. Without this, each time your application
// // reloads, a new instance of the Prisma client would be created, potentially leading
// // to connection issues.


import { PrismaClient } from "@prisma/client";
// NOTE: dotenv is typically configured outside of this file in Next.js, 
// but is kept here if you need it for standalone scripts.
// import * as dotenv from 'dotenv';
// dotenv.config(); 

// 1. Check if a global instance exists, otherwise create a new one.
// This prevents multiple Prisma instances from being created during hot-reloading 
// in development, which can lead to connection issues.
export const db = globalThis.prisma || new PrismaClient();

// 2. If not in production, save the instance to the global object.
if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = db;
}
