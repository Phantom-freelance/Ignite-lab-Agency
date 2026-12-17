"use client"
import React from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';

const Footer = () => {
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <footer className="bg-black border-t border-zinc-800 pt-20 pb-10">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        variants={containerVariants}
        className="max-w-7xl mx-auto px-6 md:px-12"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
          <motion.div variants={itemVariants}>
            <h3 className="text-yellow-400 text-4xl font-black mb-6 tracking-tight">
              Nove<span className="text-white">six</span>
            </h3>
            <p className="text-zinc-400 text-sm leading-relaxed">
              Novesix — Uniting top freelancers with clients worldwide. Fast, flexible, coordinated by our team.
            </p>
            <p className="text-zinc-500 text-sm mt-4">
              Need help? <a href="mailto:team@novesix.com" className="text-yellow-400 hover:underline">team@novesix.com</a>
            </p>
          </motion.div>

          <motion.div variants={itemVariants}>
            <h4 className="text-white font-black text-xl uppercase tracking-widest mb-6">Quick Links</h4>
            <ul className="space-y-4">
              <li><Link href="/" className="text-zinc-400 hover:text-yellow-400 transition-colors">Home</Link></li>
              <li><Link href="/about" className="text-zinc-400 hover:text-yellow-400 transition-colors">About</Link></li>
              <li><Link href="/services" className="text-zinc-400 hover:text-yellow-400 transition-colors">Services</Link></li>
              <li><Link href="/portfolio" className="text-zinc-400 hover:text-yellow-400 transition-colors">Portfolio</Link></li>
              <li><Link href="/careers" className="text-zinc-400 hover:text-yellow-400 transition-colors">Careers</Link></li>
              <li><Link href="/contact" className="text-zinc-400 hover:text-yellow-400 transition-colors">Contact</Link></li>
            </ul>
          </motion.div>

          <motion.div variants={itemVariants}>
            <h4 className="text-white font-black text-xl uppercase tracking-widest mb-6">Resources</h4>
            <ul className="space-y-4">
              <li><Link href="/pricing" className="text-zinc-400 hover:text-yellow-400 transition-colors">Pricing</Link></li>
              <li><Link href="/blogs" className="text-zinc-400 hover:text-yellow-400 transition-colors">Blog</Link></li>
              <li><Link href="/faq" className="text-zinc-400 hover:text-yellow-400 transition-colors">FAQ</Link></li>
              <li><Link href="/resources" className="text-zinc-400 hover:text-yellow-400 transition-colors">Resources</Link></li>
              <li><Link href="/hire-us" className="text-zinc-400 hover:text-yellow-400 transition-colors">Get Started</Link></li>
            </ul>
          </motion.div>

          <motion.div variants={itemVariants}>
            <h4 className="text-white font-bold text-xl mb-6">Work with Novesix</h4>
            <Link href="/partners" className="text-zinc-300 underline">Apply as a delivery partner</Link>
          </motion.div>
        </div>

        <motion.div
          variants={itemVariants}
          className="border-t border-zinc-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4"
        >
          <p className="text-zinc-500 text-sm">© 2026 Novesix. All rights reserved.</p>
          <div className="flex flex-wrap justify-center gap-4 text-sm">
            <Link href="/privacy" className="text-zinc-500 hover:text-yellow-400 transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="text-zinc-500 hover:text-yellow-400 transition-colors">Terms of Service</Link>
            <Link href="/disclaimer" className="text-zinc-500 hover:text-yellow-400 transition-colors">Disclaimer</Link>
            <Link href="/refund-policy" className="text-zinc-500 hover:text-yellow-400 transition-colors">Refund Policy</Link>
            <Link href="/cookie-policy" className="text-zinc-500 hover:text-yellow-400 transition-colors">Cookie Policy</Link>
          </div>
        </motion.div>
      </motion.div>
    </footer>
  );
};

export default Footer;
