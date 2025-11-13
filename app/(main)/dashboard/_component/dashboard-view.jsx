// "use client";

// import React from "react";
// import {
//   BarChart,
//   Bar,
//   XAxis,
//   YAxis,
//   CartesianGrid,
//   Tooltip,
//   ResponsiveContainer,
// } from "recharts";
// import {
//   BriefcaseIcon,
//   LineChart,
//   TrendingUp,
//   TrendingDown,
//   Brain,
// } from "lucide-react";
// import { format, formatDistanceToNow } from "date-fns";
// import {
//   Card,
//   CardContent,
//   CardDescription,
//   CardHeader,
//   CardTitle,
// } from "@/components/ui/card";
// import { Badge } from "@/components/ui/badge";
// import { Progress } from "@/components/ui/progress";

// const DashboardView = ({ insights }) => {
//   // Transform salary data for the chart
//   const salaryData = insights.salaryRanges.map((range) => ({
//     name: range.role,
//     min: range.min / 1000,
//     max: range.max / 1000,
//     median: range.median / 1000,
//   }));

//   const getDemandLevelColor = (level) => {
//     switch (level.toLowerCase()) {
//       case "high":
//         return "bg-green-500";
//       case "medium":
//         return "bg-yellow-500";
//       case "low":
//         return "bg-red-500";
//       default:
//         return "bg-gray-500";
//     }
//   };

//   const getMarketOutlookInfo = (outlook) => {
//     switch (outlook.toLowerCase()) {
//       case "positive":
//         return { icon: TrendingUp, color: "text-green-500" };
//       case "neutral":
//         return { icon: LineChart, color: "text-yellow-500" };
//       case "negative":
//         return { icon: TrendingDown, color: "text-red-500" };
//       default:
//         return { icon: LineChart, color: "text-gray-500" };
//     }
//   };

//   const OutlookIcon = getMarketOutlookInfo(insights.marketOutlook).icon;
//   const outlookColor = getMarketOutlookInfo(insights.marketOutlook).color;

//   // Format dates using date-fns
//   const lastUpdatedDate = format(new Date(insights.lastUpdated), "dd/MM/yyyy");
//   const nextUpdateDistance = formatDistanceToNow(
//     new Date(insights.nextUpdate),
//     { addSuffix: true }
//   );

//   return (
//     <div className="space-y-6">
//       <div className="flex justify-between items-center">
//         <Badge variant="outline">Last updated: {lastUpdatedDate}</Badge>
//       </div>

//       {/* Market Overview Cards */}
//       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
//         <Card>
//           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
//             <CardTitle className="text-sm font-medium">
//               Market Outlook
//             </CardTitle>
//             <OutlookIcon className={`h-4 w-4 ${outlookColor}`} />
//           </CardHeader>
//           <CardContent>
//             <div className="text-2xl font-bold">{insights.marketOutlook}</div>
//             <p className="text-xs text-muted-foreground">
//               Next update {nextUpdateDistance}
//             </p>
//           </CardContent>
//         </Card>

//         <Card>
//           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
//             <CardTitle className="text-sm font-medium">
//               Industry Growth
//             </CardTitle>
//             <TrendingUp className="h-4 w-4 text-muted-foreground" />
//           </CardHeader>
//           <CardContent>
//             <div className="text-2xl font-bold">
//               {insights.growthRate.toFixed(1)}%
//             </div>
//             <Progress value={insights.growthRate} className="mt-2" />
//           </CardContent>
//         </Card>

//         <Card>
//           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
//             <CardTitle className="text-sm font-medium">Demand Level</CardTitle>
//             <BriefcaseIcon className="h-4 w-4 text-muted-foreground" />
//           </CardHeader>
//           <CardContent>
//             <div className="text-2xl font-bold">{insights.demandLevel}</div>
//             <div
//               className={`h-2 w-full rounded-full mt-2 ${getDemandLevelColor(
//                 insights.demandLevel
//               )}`}
//             />
//           </CardContent>
//         </Card>

//         <Card>
//           <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
//             <CardTitle className="text-sm font-medium">Top Skills</CardTitle>
//             <Brain className="h-4 w-4 text-muted-foreground" />
//           </CardHeader>
//           <CardContent>
//             <div className="flex flex-wrap gap-1">
//               {insights.topSkills.map((skill) => (
//                 <Badge key={skill} variant="secondary">
//                   {skill}
//                 </Badge>
//               ))}
//             </div>
//           </CardContent>
//         </Card>
//       </div>

//       {/* Salary Ranges Chart */}
//       <Card className="col-span-4">
//         <CardHeader>
//           <CardTitle>Salary Ranges by Role</CardTitle>
//           <CardDescription>
//             Displaying minimum, median, and maximum salaries (in thousands)
//           </CardDescription>
//         </CardHeader>
//         <CardContent>
//           <div className="h-[400px]">
//             <ResponsiveContainer width="100%" height="100%">
//               <BarChart data={salaryData}>
//                 <CartesianGrid strokeDasharray="3 3" />
//                 <XAxis dataKey="name" />
//                 <YAxis />
//                 <Tooltip
//                   content={({ active, payload, label }) => {
//                     if (active && payload && payload.length) {
//                       return (
//                         <div className="bg-background border rounded-lg p-2 shadow-md">
//                           <p className="font-medium">{label}</p>
//                           {payload.map((item) => (
//                             <p key={item.name} className="text-sm">
//                               {item.name}: ${item.value}K
//                             </p>
//                           ))}
//                         </div>
//                       );
//                     }
//                     return null;
//                   }}
//                 />
//                 <Bar dataKey="min" fill="#94a3b8" name="Min Salary (K)" />
//                 <Bar dataKey="median" fill="#64748b" name="Median Salary (K)" />
//                 <Bar dataKey="max" fill="#475569" name="Max Salary (K)" />
//               </BarChart>
//             </ResponsiveContainer>
//           </div>
//         </CardContent>
//       </Card>

//       {/* Industry Trends */}
//       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//         <Card>
//           <CardHeader>
//             <CardTitle>Key Industry Trends</CardTitle>
//             <CardDescription>
//               Current trends shaping the industry
//             </CardDescription>
//           </CardHeader>
//           <CardContent>
//             <ul className="space-y-4">
//               {insights.keyTrends.map((trend, index) => (
//                 <li key={index} className="flex items-start space-x-2">
//                   <div className="h-2 w-2 mt-2 rounded-full bg-primary" />
//                   <span>{trend}</span>
//                 </li>
//               ))}
//             </ul>
//           </CardContent>
//         </Card>

//         <Card>
//           <CardHeader>
//             <CardTitle>Recommended Skills</CardTitle>
//             <CardDescription>Skills to consider developing</CardDescription>
//           </CardHeader>
//           <CardContent>
//             <div className="flex flex-wrap gap-2">
//               {insights.recommendedSkills.map((skill) => (
//                 <Badge key={skill} variant="outline">
//                   {skill}
//                 </Badge>
//               ))}
//             </div>
//           </CardContent>
//         </Card>
//       </div>
//     </div>
//   );
// };

// export default DashboardView;

import React from 'react';

// Use lucide-react icons (assuming it's available in your setup)
import { TrendingUp, DollarSign, Zap, Briefcase, ChevronRight } from 'lucide-react';

// Fallback data structure for display if insights are null
const EMPTY_INSIGHTS = {
  marketOutlook: 'N/A',
  growthRate: 0,
  demandLevel: 'N/A',
  topSkills: [],
  keyTrends: [],
  recommendedSkills: [],
  salaryRanges: [],
};

// Component to render a list of items (e.g., skills, trends)
const InsightList = ({ title, items, Icon }) => (
  <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 h-full">
    <div className="flex items-center text-indigo-600 mb-4">
      <Icon className="w-6 h-6 mr-2" />
      <h3 className="text-xl font-semibold text-gray-800">{title}</h3>
    </div>
    {items.length > 0 ? (
      <ul className="space-y-3">
        {items.map((item, index) => (
          <li key={index} className="flex items-start text-gray-600">
            <ChevronRight className="w-4 h-4 mt-1 mr-2 text-indigo-400 flex-shrink-0" />
            <p className="text-sm">{item}</p>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-gray-500 text-sm italic">No data available yet. Insights are generating...</p>
    )}
  </div>
);

// Main component to display all industry data
const DashboardView = ({ insights }) => {
  // If insights is null (due to user not onboarded or still generating), use fallback data
  const data = insights || EMPTY_INSIGHTS;

  if (!insights) {
    return (
      <div className="flex justify-center items-center p-12 h-[50vh]">
        <div className="text-center p-8 bg-white rounded-xl shadow-2xl max-w-lg">
          <Briefcase className="w-12 h-12 text-indigo-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-800 mb-2">Insights Unavailable</h2>
          <p className="text-gray-600 mb-4">
            It looks like your industry insights are still being generated or you haven't completed your professional profile yet.
          </p>
          <p className="text-sm text-gray-500">
            Please check back in a moment or ensure your profile is fully submitted to trigger the AI analysis.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-8 border-b pb-2">
            Industry Overview: {data.industry}
        </h1>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10">
          
          <MetricCard 
            Icon={TrendingUp} 
            title="Market Outlook" 
            value={data.marketOutlook} 
            description="The current sentiment and direction of the industry."
            colorClass="text-green-600"
          />

          <MetricCard 
            Icon={Zap} 
            title="Growth Rate" 
            value={`${data.growthRate}%`} 
            description="Estimated annual growth rate based on recent data."
            colorClass="text-blue-600"
          />

          <MetricCard 
            Icon={DollarSign} 
            title="Demand Level" 
            value={data.demandLevel} 
            description="Current job market intensity for related roles."
            colorClass="text-yellow-600"
          />

        </div>

        {/* Skill and Trend Lists */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          <InsightList 
            title="Top Essential Skills" 
            items={data.topSkills} 
            Icon={Briefcase}
          />
          <InsightList 
            title="Key Industry Trends" 
            items={data.keyTrends} 
            Icon={TrendingUp}
          />
          <InsightList 
            title="Recommended Skills to Learn" 
            items={data.recommendedSkills} 
            Icon={Zap}
          />
        </div>

        {/* Salary Ranges Table */}
        <SalaryTable salaryRanges={data.salaryRanges} />

      </div>
    </div>
  );
};

// Helper component for the key metrics cards
const MetricCard = ({ Icon, title, value, description, colorClass }) => (
    <div className="bg-white p-6 rounded-xl shadow-xl border-l-4 border-indigo-500 transform hover:scale-[1.02] transition duration-300">
        <div className="flex items-start justify-between">
            <div>
                <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">{title}</p>
                <div className={`text-4xl font-bold mt-1 ${colorClass}`}>
                    {value}
                </div>
            </div>
            <Icon className={`w-10 h-10 p-2 rounded-full ${colorClass} bg-opacity-10`} />
        </div>
        <p className="text-xs text-gray-400 mt-2">{description}</p>
    </div>
);

// Helper component for the salary table
const SalaryTable = ({ salaryRanges }) => (
    <div className="bg-white p-6 rounded-xl shadow-xl overflow-hidden">
        <h3 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
            <DollarSign className="w-5 h-5 mr-2 text-indigo-600" /> Salary Benchmarks
        </h3>
        
        {salaryRanges && salaryRanges.length > 0 ? (
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            {['Role', 'Min Salary (USD)', 'Median Salary (USD)', 'Max Salary (USD)'].map(header => (
                                <th key={header} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    {header}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {salaryRanges.map((range, index) => (
                            <tr key={index} className="hover:bg-indigo-50">
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{range.role}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${range.min.toLocaleString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-indigo-600 font-semibold">${range.median.toLocaleString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">${range.max.toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        ) : (
            <p className="text-gray-500 text-sm italic py-4">Salary data is currently unavailable.</p>
        )}
    </div>
);

export default DashboardView;
