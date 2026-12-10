import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Kutilmagan texnik xatolik yuz berdi.",
    };
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#181818] border border-white/10 p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center">
              <AlertTriangle size={24} />
            </div>
            <h1 className="text-xl font-bold font-display">Ilovada xatolik yuz berdi</h1>
            <p className="text-sm text-neutral-400 leading-relaxed">{this.state.message}</p>
            <button
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1DB954] text-black font-semibold text-sm hover:bg-[#1ED760] transition-colors cursor-pointer"
            >
              <RotateCcw size={16} />
              Ilovani qayta yuklash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
