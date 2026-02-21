/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Youtube, 
  Twitter, 
  PenTool, 
  TrendingUp, 
  Zap, 
  ArrowRight, 
  CheckCircle2, 
  Bookmark,
  DollarSign, 
  ExternalLink,
  Menu,
  X,
  ChevronRight,
  Clock
} from 'lucide-react';
import Markdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { GoogleGenAI, Type } from "@google/genai";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

interface TopicCategory {
  id: string;
  name: string;
  prompts: string[];
}

interface DailyData {
  categories: TopicCategory[];
}

export default function App() {
  const [dailyContent, setDailyContent] = useState<DailyData | null>(null);
  const [dailyImage, setDailyImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [savedPrompts, setSavedPrompts] = useState<string[]>(() => {
    const saved = localStorage.getItem('creator_spark_saved');
    return saved ? JSON.parse(saved) : [];
  });
  const [view, setView] = useState<'home' | 'saved'>('home');

  useEffect(() => {
    localStorage.setItem('creator_spark_saved', JSON.stringify(savedPrompts));
  }, [savedPrompts]);

  useEffect(() => {
    initContent();
  }, []);

  const toggleSavePrompt = (prompt: string) => {
    setSavedPrompts(prev => 
      prev.includes(prompt) 
        ? prev.filter(p => p !== prompt) 
        : [...prev, prompt]
    );
  };

  const initContent = async () => {
    setLoading(true);
    try {
      // 1. Check backend for existing content
      const response = await fetch('/api/daily-topics');
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await response.text();
        console.error("Expected JSON but got:", text.substring(0, 100));
        throw new Error("Received non-JSON response from server");
      }

      const data = await response.json();
      
      if (data.content) {
        try {
          const parsed = JSON.parse(data.content);
          setDailyContent(parsed);
          if (parsed.categories?.length > 0) {
            setActiveCategory(parsed.categories[0].id);
          }
        } catch (e) {
          console.error("Failed to parse stored content:", e);
          // Fallback if it's old markdown
          setDailyContent(null);
          await generateAndSaveTopics();
        }
        setDailyImage(data.imageUrl);
      } else {
        // 2. If no content, generate it on frontend
        await generateAndSaveTopics();
      }
    } catch (error) {
      console.error('Error initializing topics:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateAndSaveTopics = async () => {
    const today = new Date().toISOString().split("T")[0];
    try {
      // Generate Structured Content
      const result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          {
            role: "user",
            parts: [{ text: `Generate a comprehensive list of trending content topics and creative prompts for today (${today}). 
            Categorize them into exactly these 4 categories:
            1. YouTube Shorts Ideas
            2. Instagram Reels Trends
            3. Blog Post Prompts
            4. Podcast Episodes
            
            For each category, provide 3-5 specific, actionable, and creative prompts.` }]
          }
        ],
        config: {
          systemInstruction: "You are a world-class content strategist. Return a JSON object with a 'categories' array. Each category should have an 'id' (kebab-case), 'name', and 'prompts' (array of strings).",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              categories: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    name: { type: Type.STRING },
                    prompts: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING }
                    }
                  },
                  required: ["id", "name", "prompts"]
                }
              }
            },
            required: ["categories"]
          }
        }
      });

      const contentStr = result.text || "{}";
      const content = JSON.parse(contentStr) as DailyData;
      setDailyContent(content);
      if (content.categories?.length > 0) {
        setActiveCategory(content.categories[0].id);
      }

      // Generate Image
      let imageUrl = null;
      try {
        const imageResult = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [
              {
                text: `A vibrant, high-energy, brutalist-style digital illustration representing today's content trends. Use neon green, black, and white. Professional, modern, and inspiring for creators.`,
              },
            ],
          },
          config: {
            imageConfig: {
              aspectRatio: "16:9"
            }
          }
        });

        for (const part of imageResult.candidates[0].content.parts) {
          if (part.inlineData) {
            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
            setDailyImage(imageUrl);
            break;
          }
        }
      } catch (imgErr) {
        console.error("Image generation failed:", imgErr);
      }

      // 3. Save to backend for other users
      const saveResponse = await fetch('/api/daily-topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: contentStr, imageUrl })
      });

      if (!saveResponse.ok) {
        console.warn('Failed to save topics to backend:', saveResponse.status);
      }
    } catch (error) {
      console.error('AI Generation Error:', error);
      setDailyContent(null);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    await generateAndSaveTopics();
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-white border-b-2 border-brutal-black px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <div className="bg-brutal-black p-1.5 rounded-sm">
            <Sparkles className="text-neon-green w-6 h-6" />
          </div>
          <span className="font-display text-2xl tracking-tighter uppercase">CreatorSpark</span>
        </div>

        {/* Desktop Nav */}
        <div className="hidden md:flex items-center gap-8 font-bold uppercase text-sm tracking-widest">
          <button 
            onClick={() => setView('home')} 
            className={cn("hover:text-neon-green transition-colors", view === 'home' && "text-neon-green underline underline-offset-4")}
          >
            Daily Prompts
          </button>
          <button 
            onClick={() => setView('saved')} 
            className={cn("hover:text-neon-green transition-colors flex items-center gap-2", view === 'saved' && "text-neon-green underline underline-offset-4")}
          >
            Saved {savedPrompts.length > 0 && <span className="bg-neon-green text-brutal-black px-1.5 py-0.5 text-[10px] rounded-full">{savedPrompts.length}</span>}
          </button>
          <a href="#pricing" className="hover:text-neon-green transition-colors">Premium</a>
          <a href="#affiliates" className="hover:text-neon-green transition-colors">Gear</a>
          <button className="brutal-btn text-xs py-2">Join Community</button>
        </div>

        {/* Mobile Menu Toggle */}
        <button className="md:hidden" onClick={() => setIsMenuOpen(!isMenuOpen)}>
          {isMenuOpen ? <X /> : <Menu />}
        </button>
      </nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-white pt-24 px-6 md:hidden"
          >
            <div className="flex flex-col gap-8 font-display text-4xl uppercase">
              <a href="#daily" onClick={() => setIsMenuOpen(false)}>Daily Prompts</a>
              <a href="#pricing" onClick={() => setIsMenuOpen(false)}>Premium</a>
              <a href="#affiliates" onClick={() => setIsMenuOpen(false)}>Gear</a>
              <button className="brutal-btn text-xl">Join Community</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-grow">
        {view === 'home' ? (
          <>
            {/* Hero Section */}
            <section className="relative overflow-hidden bg-brutal-black text-white py-20 px-6">
          <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 bg-neon-green text-brutal-black px-3 py-1 font-bold text-xs uppercase mb-6">
                <TrendingUp size={14} />
                Trending Now
              </div>
              <h1 className="font-display text-6xl md:text-8xl lg:text-9xl leading-[0.85] uppercase mb-8">
                Spark Your <br />
                <span className="text-neon-green">Next Viral</span> <br />
                Hit.
              </h1>
              <p className="text-xl text-zinc-400 max-w-md mb-10 font-light">
                AI-powered daily content prompts, video topics, and social hooks designed for the modern creator economy.
              </p>
              <div className="flex flex-wrap gap-4">
                <a href="#daily" className="brutal-btn bg-neon-green text-brutal-black">
                  Get Today's Prompts
                </a>
                <button className="px-6 py-3 border-2 border-white font-bold uppercase hover:bg-white hover:text-brutal-black transition-all">
                  Watch Demo
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative hidden md:block"
            >
              <div className="brutal-border bg-white p-8 rotate-3">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 rounded-full bg-zinc-200" />
                  <div>
                    <div className="h-4 w-32 bg-zinc-200 rounded mb-2" />
                    <div className="h-3 w-20 bg-zinc-100 rounded" />
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="h-4 w-full bg-zinc-100 rounded" />
                  <div className="h-4 w-full bg-zinc-100 rounded" />
                  <div className="h-4 w-3/4 bg-zinc-100 rounded" />
                </div>
                <div className="mt-8 flex justify-between items-center">
                  <div className="flex gap-2">
                    <div className="w-8 h-8 rounded-full bg-neon-green/20 flex items-center justify-center">
                      <Youtube size={16} className="text-neon-green" />
                    </div>
                    <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <Twitter size={16} className="text-blue-500" />
                    </div>
                  </div>
                  <div className="text-xs font-bold uppercase text-zinc-400">Gen-AI Powered</div>
                </div>
              </div>
              {/* Decorative elements */}
              <div className="absolute -top-10 -right-10 w-32 h-32 bg-neon-green rounded-full blur-3xl opacity-20" />
              <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-500 rounded-full blur-3xl opacity-10" />
            </motion.div>
          </div>
        </section>

        {/* Marquee */}
        <div className="bg-neon-green border-y-2 border-brutal-black overflow-hidden py-4">
          <div className="animate-marquee whitespace-nowrap flex gap-12 items-center">
            {[1, 2, 3, 4].map((i) => (
              <React.Fragment key={i}>
                <span className="font-display text-2xl uppercase">Daily Prompts</span>
                <Sparkles size={24} />
                <span className="font-display text-2xl uppercase">Viral Hooks</span>
                <TrendingUp size={24} />
                <span className="font-display text-2xl uppercase">SEO Optimized</span>
                <Zap size={24} />
                <span className="font-display text-2xl uppercase">Creator Economy</span>
                <ArrowRight size={24} />
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Daily Content Section */}
        <section id="daily" className="py-24 px-6 max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-end mb-12 gap-6">
            <div>
              <h2 className="font-display text-5xl md:text-7xl uppercase mb-4">Today's Spark</h2>
              <div className="flex items-center gap-2 text-zinc-500 font-mono text-sm">
                <Clock size={16} />
                Updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
              </div>
            </div>
            <button 
              onClick={handleRefresh}
              className="brutal-btn flex items-center gap-2"
              disabled={loading}
            >
              <Zap size={18} className={loading ? "animate-pulse" : ""} />
              Refresh Ideas
            </button>
          </div>

          <div className="brutal-border bg-white p-8 md:p-12 min-h-[400px]">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-full py-20">
                <div className="w-16 h-16 border-4 border-brutal-black border-t-neon-green rounded-full animate-spin mb-6" />
                <p className="font-display text-xl uppercase animate-pulse">Consulting the AI Oracle...</p>
              </div>
            ) : (
              <div className="space-y-12">
                {dailyImage && (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="brutal-border overflow-hidden bg-brutal-black"
                  >
                    <img 
                      src={dailyImage} 
                      alt="Daily Content Theme" 
                      className="w-full h-auto object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </motion.div>
                )}

                {dailyContent && dailyContent.categories && (
                  <div className="space-y-8">
                    {/* Category Tabs */}
                    <div className="flex flex-wrap gap-2 border-b-2 border-brutal-black pb-4">
                      {dailyContent.categories.map((cat) => (
                        <button
                          key={cat.id}
                          onClick={() => setActiveCategory(cat.id)}
                          className={cn(
                            "px-4 py-2 font-display uppercase text-sm transition-all",
                            activeCategory === cat.id 
                              ? "bg-brutal-black text-white" 
                              : "hover:bg-neon-green"
                          )}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>

                    {/* Active Category Content */}
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeCategory}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-6"
                      >
                        {dailyContent.categories.find(c => c.id === activeCategory)?.prompts.map((prompt, idx) => (
                          <div key={idx} className="brutal-border p-6 bg-zinc-50 flex gap-4 items-start group relative">
                            <div className="bg-neon-green text-brutal-black font-display px-2 py-1 text-xs">
                              {String(idx + 1).padStart(2, '0')}
                            </div>
                            <p className="text-lg font-medium leading-relaxed flex-grow">{prompt}</p>
                            <button 
                              onClick={() => toggleSavePrompt(prompt)}
                              className={cn(
                                "p-2 border-2 border-brutal-black transition-all",
                                savedPrompts.includes(prompt) 
                                  ? "bg-brutal-black text-neon-green" 
                                  : "bg-white hover:bg-neon-green"
                              )}
                              title={savedPrompts.includes(prompt) ? "Remove from saved" : "Save for later"}
                            >
                              <Bookmark size={18} className={savedPrompts.includes(prompt) ? "fill-current" : ""} />
                            </button>
                          </div>
                        ))}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                )}

                {!dailyContent && !loading && (
                  <div className="text-center py-12">
                    <p className="text-zinc-500 uppercase font-bold">No content available today. Check back soon!</p>
                  </div>
                )}

                {/* Social Sharing */}
                <div className="mt-12 pt-8 border-t-2 border-brutal-black">
                  <p className="font-display text-xl uppercase mb-4">Share the Spark</p>
                  <div className="flex flex-wrap gap-4">
                    <button 
                      onClick={() => {
                        const text = encodeURIComponent("Check out today's content sparks on CreatorSpark AI! 🚀");
                        const url = encodeURIComponent(window.location.href);
                        window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, '_blank');
                      }}
                      className="brutal-btn flex items-center gap-2 bg-[#1DA1F2] text-white hover:bg-[#1a91da]"
                    >
                      <Twitter size={18} /> Twitter
                    </button>
                    <button 
                      onClick={() => {
                        const url = encodeURIComponent(window.location.href);
                        window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank');
                      }}
                      className="brutal-btn flex items-center gap-2 bg-[#4267B2] text-white hover:bg-[#365899]"
                    >
                      <X size={18} /> Facebook
                    </button>
                    <button 
                      onClick={() => {
                        const url = encodeURIComponent(window.location.href);
                        window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${url}`, '_blank');
                      }}
                      className="brutal-btn flex items-center gap-2 bg-[#0077B5] text-white hover:bg-[#005582]"
                    >
                      <ExternalLink size={18} /> LinkedIn
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Categories / SEO Content */}
        <section className="bg-zinc-100 py-24 px-6 border-y-2 border-brutal-black">
          <div className="max-w-7xl mx-auto">
            <h2 className="font-display text-4xl md:text-6xl uppercase mb-16 text-center">Built for Every Platform</h2>
            <div className="grid md:grid-cols-4 gap-8">
              {[
                { icon: <Youtube />, title: "YouTube", desc: "Long-form strategies and high-CTR thumbnail concepts." },
                { icon: <TrendingUp />, title: "Shorts/Reels", desc: "Fast-paced hooks and trending audio transitions." },
                { icon: <PenTool />, title: "Blogging", desc: "SEO-friendly headlines and deep-dive article structures." },
                { icon: <Twitter />, title: "Socials", desc: "High-engagement threads and community-building posts." }
              ].map((cat, i) => (
                <div key={i} className="brutal-border bg-white p-6 hover:bg-neon-green transition-colors group">
                  <div className="mb-4 p-3 bg-zinc-100 rounded-sm inline-block group-hover:bg-white transition-colors">
                    {cat.icon}
                  </div>
                  <h3 className="font-display text-2xl uppercase mb-2">{cat.title}</h3>
                  <p className="text-zinc-600 text-sm leading-relaxed">{cat.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing / Premium Section */}
        <section id="pricing" className="py-24 px-6 max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-display text-5xl md:text-7xl uppercase mb-4">Go Pro</h2>
            <p className="text-xl text-zinc-500">Unlock advanced AI tools and personalized content coaching.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Free Plan */}
            <div className="brutal-border bg-white p-8 flex flex-col">
              <h3 className="font-display text-3xl uppercase mb-2">Starter</h3>
              <div className="text-4xl font-display mb-6">$0<span className="text-lg text-zinc-400">/mo</span></div>
              <ul className="space-y-4 mb-12 flex-grow">
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Daily General Prompts</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Basic SEO Keywords</li>
                <li className="flex items-center gap-2 text-zinc-400"><X size={18} /> Personalized AI Coaching</li>
                <li className="flex items-center gap-2 text-zinc-400"><X size={18} /> Trend Forecasting</li>
              </ul>
              <button className="brutal-btn w-full">Current Plan</button>
            </div>

            {/* Pro Plan */}
            <div className="brutal-border bg-brutal-black text-white p-8 flex flex-col relative scale-105 z-10">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-neon-green text-brutal-black px-4 py-1 font-bold text-xs uppercase">Most Popular</div>
              <h3 className="font-display text-3xl uppercase mb-2">Creator Pro</h3>
              <div className="text-4xl font-display mb-6 text-neon-green">$19<span className="text-lg text-zinc-500">/mo</span></div>
              <ul className="space-y-4 mb-12 flex-grow">
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Unlimited AI Prompts</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Niche-Specific Ideas</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Viral Hook Generator</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Early Trend Alerts</li>
              </ul>
              <button className="brutal-btn w-full bg-neon-green text-brutal-black">Upgrade Now</button>
            </div>

            {/* Agency Plan */}
            <div className="brutal-border bg-white p-8 flex flex-col">
              <h3 className="font-display text-3xl uppercase mb-2">Agency</h3>
              <div className="text-4xl font-display mb-6">$49<span className="text-lg text-zinc-400">/mo</span></div>
              <ul className="space-y-4 mb-12 flex-grow">
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Everything in Pro</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Multi-User Access</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Custom Brand Voice AI</li>
                <li className="flex items-center gap-2"><CheckCircle2 size={18} className="text-neon-green" /> Priority Support</li>
              </ul>
              <button className="brutal-btn w-full">Contact Sales</button>
            </div>
          </div>
        </section>

        {/* Affiliate / Gear Section */}
        <section id="affiliates" className="bg-brutal-black text-white py-24 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col md:flex-row justify-between items-center mb-16 gap-8">
              <h2 className="font-display text-5xl md:text-7xl uppercase">The Creator Stack</h2>
              <p className="text-zinc-400 max-w-sm">The best gear and tools to elevate your production quality. Hand-picked by our team.</p>
            </div>
            
            <div className="grid md:grid-cols-3 gap-8">
              {[
                { name: "Shure SM7B", price: "$399", img: "https://picsum.photos/seed/mic/400/300", link: "#" },
                { name: "Sony ZV-E10", price: "$699", img: "https://picsum.photos/seed/camera/400/300", link: "#" },
                { name: "Elgato Key Light", price: "$199", img: "https://picsum.photos/seed/light/400/300", link: "#" }
              ].map((item, i) => (
                <div key={i} className="brutal-border bg-zinc-900 overflow-hidden group">
                  <div className="relative h-48 overflow-hidden">
                    <img 
                      src={item.img} 
                      alt={item.name} 
                      className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute top-4 right-4 bg-neon-green text-brutal-black px-2 py-1 font-bold text-xs uppercase">Recommended</div>
                  </div>
                  <div className="p-6">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-display text-xl uppercase">{item.name}</h3>
                      <span className="text-neon-green font-mono">{item.price}</span>
                    </div>
                    <button className="w-full py-2 border border-white/20 hover:bg-white hover:text-brutal-black transition-all flex items-center justify-center gap-2 text-sm font-bold uppercase">
                      View on Amazon <ExternalLink size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-32 px-6 text-center bg-neon-green border-y-2 border-brutal-black">
          <div className="max-w-3xl mx-auto">
            <h2 className="font-display text-6xl md:text-8xl uppercase mb-8 leading-none">Stop Staring at a Blank Screen.</h2>
            <p className="text-2xl font-bold uppercase mb-12">Join 10,000+ creators getting daily inspiration.</p>
            <div className="flex flex-col md:flex-row gap-4 justify-center">
              <input 
                type="email" 
                placeholder="Enter your email" 
                className="px-6 py-4 border-2 border-brutal-black bg-white focus:outline-none focus:ring-2 focus:ring-brutal-black md:w-80"
              />
              <button className="brutal-btn bg-brutal-black text-white">Subscribe Free</button>
            </div>
          </div>
        </section>
      </>
    ) : (
          <section className="py-24 px-6 max-w-5xl mx-auto min-h-[60vh]">
            <div className="flex justify-between items-end mb-12">
              <div>
                <h2 className="font-display text-5xl md:text-7xl uppercase mb-4">Saved Sparks</h2>
                <p className="text-zinc-500 font-mono text-sm uppercase">Your personal collection of viral ideas</p>
              </div>
              <button 
                onClick={() => setView('home')}
                className="brutal-btn flex items-center gap-2"
              >
                <ArrowRight className="rotate-180" size={18} /> Back to Daily
              </button>
            </div>

            {savedPrompts.length === 0 ? (
              <div className="brutal-border bg-white p-12 text-center">
                <p className="text-zinc-400 font-display text-2xl uppercase mb-6">No saved prompts yet</p>
                <button onClick={() => setView('home')} className="brutal-btn">Explore Today's Topics</button>
              </div>
            ) : (
              <div className="grid gap-6">
                {savedPrompts.map((prompt, idx) => (
                  <motion.div 
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    key={prompt} 
                    className="brutal-border p-6 bg-white flex gap-4 items-start"
                  >
                    <div className="bg-brutal-black text-neon-green font-display px-2 py-1 text-xs">
                      {String(idx + 1).padStart(2, '0')}
                    </div>
                    <p className="text-lg font-medium leading-relaxed flex-grow">{prompt}</p>
                    <button 
                      onClick={() => toggleSavePrompt(prompt)}
                      className="p-2 border-2 border-brutal-black bg-brutal-black text-white hover:bg-red-500 transition-colors"
                      title="Remove"
                    >
                      <X size={18} />
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t-2 border-brutal-black py-12 px-6">
        <div className="max-w-7xl mx-auto grid md:grid-cols-4 gap-12">
          <div className="col-span-2">
            <div className="flex items-center gap-2 mb-6">
              <div className="bg-brutal-black p-1.5 rounded-sm">
                <Sparkles className="text-neon-green w-6 h-6" />
              </div>
              <span className="font-display text-2xl tracking-tighter uppercase">CreatorSpark</span>
            </div>
            <p className="text-zinc-500 max-w-md mb-8">
              Empowering the next generation of digital storytellers with AI-driven insights and daily creative sparks.
            </p>
            <div className="flex gap-4">
              <div className="w-10 h-10 border-2 border-brutal-black flex items-center justify-center hover:bg-neon-green transition-colors cursor-pointer">
                <Twitter size={20} />
              </div>
              <div className="w-10 h-10 border-2 border-brutal-black flex items-center justify-center hover:bg-neon-green transition-colors cursor-pointer">
                <Youtube size={20} />
              </div>
            </div>
          </div>
          
          <div>
            <h4 className="font-display text-xl uppercase mb-6">Resources</h4>
            <ul className="space-y-4 text-sm font-bold uppercase text-zinc-500">
              <li><a href="#" className="hover:text-brutal-black">Daily Topics</a></li>
              <li><a href="#" className="hover:text-brutal-black">Viral Hooks</a></li>
              <li><a href="#" className="hover:text-brutal-black">SEO Guide</a></li>
              <li><a href="#" className="hover:text-brutal-black">Creator Tools</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-xl uppercase mb-6">Company</h4>
            <ul className="space-y-4 text-sm font-bold uppercase text-zinc-500">
              <li><a href="#" className="hover:text-brutal-black">About Us</a></li>
              <li><a href="#" className="hover:text-brutal-black">Privacy Policy</a></li>
              <li><a href="#" className="hover:text-brutal-black">Terms of Service</a></li>
              <li><a href="#" className="hover:text-brutal-black">Contact</a></li>
            </ul>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-12 pt-12 border-t border-zinc-100 text-center text-xs font-mono text-zinc-400">
          © {new Date().getFullYear()} CreatorSpark AI. All rights reserved. Built for the creator economy.
        </div>
      </footer>
    </div>
  );
}
