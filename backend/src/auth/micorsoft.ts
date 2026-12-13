import { createRemoteJWKSet, jwtVerify } from "jose";

const tenantId = process.env.MS_TENANT_ID;
const clientId = process.env.MS_CLIENT_ID;


const microsoftKeys = createRemoteJWKSet(
    new URL (`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`)
);

export interface MicrosoftUser{
    oid : string;
    name : string;
    email : string;

}

export async function verifyMicrosoftToken(idToken: string): Promise<MicrosoftUser>{
    const {payload} = await jwtVerify(idToken, microsoftKeys,{
        issuer: `https://login.microsoftonline.com/${tenantId}/v2.0`,

        audience: clientId,

    });


    const email = String(payload.preferred_username ?? payload.email ?? '').toLowerCase();
    if(!payload.oid || !email) throw new Error ('Token is missing oid or email');

    return{
        oid: String(payload.iod),
        email,
        name: String(payload.name ?? email),
    }
}