import React from 'react';
import { Mail, Tag, FileText, ArrowRight, LogIn, Users } from 'lucide-react';
import { Logo } from '../common/Logo';

export const HomePage = ({ onGetStarted }) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col font-sans text-slate-800">
      {/* 1. Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex justify-between items-center">
          <div className="flex items-center gap-3.5">
            <Logo size="md" className="h-11 w-auto" />
            <div className="border-l border-slate-200 pl-3.5">
              <h1 className="text-base font-bold text-slate-900 tracking-tight leading-none">
                KUCCPS ICT Support
              </h1>
              <p className="text-[11px] text-slate-500 font-medium mt-1">Internal Ticketing System</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={onGetStarted}
              className="px-4 py-2 bg-[#990024] hover:bg-[#80001e] active:bg-[#6c0019] text-white text-xs sm:text-sm font-semibold rounded-lg shadow-sm hover:shadow transition-all flex items-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Login</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Two-Column Hero */}
      <main className="flex-1 flex items-center py-12 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            
            {/* Left Column: Heading, Context & Action */}
            <div className="lg:col-span-6 space-y-6 text-left">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-[#990024] border border-red-200">
                Internal ICT Support Portal
              </span>

              <h2 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Welcome to the <br className="hidden sm:block" />
                <span className="text-[#990024]">KUCCPS ICT Support</span> Center
              </h2>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-normal">
                To improve our service delivery and ensure that all ICT-related requests are handled efficiently, KUCCPS ICT utilizes an internal support ticket system.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  onClick={onGetStarted}
                  className="px-6 py-3.5 bg-[#990024] hover:bg-[#80001e] active:bg-[#6c0019] text-white text-sm font-semibold rounded-xl shadow-md hover:shadow-lg transition-all flex items-center gap-2.5 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Login</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>
                <span className="text-xs text-slate-500 font-medium">
                  Use your domain / AD credentials
                </span>
              </div>
            </div>

            {/* Right Column: Information Cards */}
            <div className="lg:col-span-6">
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xl p-6 sm:p-8 space-y-4">
                
                {/* Feature 1: Unique Ticket Number */}
                <div className="flex items-start gap-4 p-4 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-200 transition-all">
                  <div className="w-10 h-10 rounded-lg bg-red-50 text-[#990024] flex items-center justify-center shrink-0 border border-red-100">
                    <Tag className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                      Unique Ticket Number
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      Each request you submit will be assigned a unique ticket number for easy tracking.
                    </p>
                  </div>
                </div>

                {/* Feature 2: Request History */}
                <div className="flex items-start gap-4 p-4 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-200 transition-all">
                  <div className="w-10 h-10 rounded-lg bg-red-50 text-[#990024] flex items-center justify-center shrink-0 border border-red-100">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                      Request History
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      View the full history of your past ICT support requests.
                    </p>
                  </div>
                </div>

                {/* Feature 3: Team Collaboration */}
                <div className="flex items-start gap-4 p-4 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-200 transition-all">
                  <div className="w-10 h-10 rounded-lg bg-red-50 text-[#990024] flex items-center justify-center shrink-0 border border-red-100">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                      Team Collaboration
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      ICT staff work together to resolve your issues efficiently and transparently.
                    </p>
                  </div>
                </div>

                {/* Feature 4: How to Submit a Request */}
                <div className="p-4 rounded-xl border border-red-100 bg-gradient-to-br from-red-50/70 to-red-50/30">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Mail className="w-4 h-4 text-[#990024]" />
                    <h3 className="font-bold text-slate-900 text-sm">
                      How to Submit a Request
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 mb-2.5">
                    To submit an ICT support request, simply send an email to:
                  </p>
                  <a 
                    href="mailto:support@kuccps.ac.ke" 
                    className="inline-flex items-center gap-2 text-sm font-bold text-[#990024] hover:text-[#7a001d] bg-white px-3 py-1.5 rounded-lg border border-red-200 shadow-2xs hover:shadow-xs transition-all"
                  >
                    <span>support@kuccps.ac.ke</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>

              </div>
            </div>

          </div>
        </div>
      </main>

      {/* 3. Footer */}
      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500 gap-2">
          <p>&copy; {new Date().getFullYear()} Kenya Universities and Colleges Central Placement Service (KUCCPS)</p>
          <p className="text-slate-400">ICT Support Center - Internal Use Only</p>
        </div>
      </footer>
    </div>
  );
};
