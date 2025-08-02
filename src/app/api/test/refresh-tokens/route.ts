import { NextResponse } from 'next/server'
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

export async function GET() {
  // Only allow authenticated users to test
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    console.log('🧪 Testing token refresh cron job...')
    
    // Call our cron endpoint with the secret
    const response = await fetch(`${process.env.NEXTAUTH_URL}/api/cron/refresh-tokens`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${process.env.CRON_SECRET}`
      }
    })

    const result = await response.json()
    
    return NextResponse.json({
      message: 'Test completed',
      cronResponse: result,
      status: response.status
    })

  } catch (error) {
    console.error('❌ Test failed:', error)
    return NextResponse.json(
      { error: 'Test failed', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}