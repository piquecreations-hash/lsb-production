import { SignInButton, SignedIn, SignedOut, UserButton } from '@clerk/nextjs'
import { auth } from '@clerk/nextjs'
import { prisma } from "@/lib/prisma"
import Board from "@/components/Board"
import type { Lesson } from "@/types"

export const dynamic = "force-dynamic"

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Lesson Structuring Board
          </h1>
          <div>
            <SignedOut>
              <SignInButton mode="modal">
                <button className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800">
                  Sign In
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <UserButton afterSignOutUrl="/" />
            </SignedIn>
          </div>
        </div>
      </header>

      <main>
        <SignedOut>
          <div className="max-w-3xl mx-auto px-6 py-16 text-center">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Transform messy lesson notes into structured plans
            </h2>
            <p className="text-lg text-gray-600 mb-8">
              Sign in to start organizing your lessons.
            </p>
            <SignInButton mode="modal">
              <button className="px-6 py-3 bg-black text-white rounded-md hover:bg-gray-800">
                Get Started Free
              </button>
            </SignInButton>
          </div>
        </SignedOut>

        <SignedIn>
          <BoardContent />
        </SignedIn>
      </main>
    </div>
  )
}

async function BoardContent() {
  const { userId } = auth()
  
  if (!userId) {
    return <div className="p-8 text-center">Authentication required</div>
  }

  let lesson = await prisma.lesson.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: { blocks: { orderBy: { order: "asc" } } },
  })

  if (!lesson) {
    lesson = await prisma.lesson.create({
      data: { 
        userId,
        title: "My First Lesson" 
      },
      include: { blocks: true },
    })
  }

  return <Board initialLesson={lesson as unknown as Lesson} />
}