export default function handler(_request,response){
  response.setHeader('Cache-Control','no-store');
  response.status(200).json({application:'ApazPlayer',version:'0.4.0',status:'ready',cloud:Boolean(process.env.SUPABASE_URL&&process.env.SUPABASE_PUBLISHABLE_KEY)});
}
