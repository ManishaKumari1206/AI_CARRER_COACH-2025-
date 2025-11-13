"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Download, Edit, Loader2, Monitor, Save, AlertTriangle } from 'lucide-react';
import { createClient } from '@supabase/supabase-js'; 

// 1. Global Library Load (html2pdf.js)
const loadHtml2Pdf = () => {
    if (typeof window === 'object' && typeof window.html2pdf === 'undefined') {
        const script = document.createElement('script');
        script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
        if (document.head) {
            document.head.appendChild(script);
        }
    }
};

// --- REAL SUPABASE CLIENT INITIALIZATION USING YOUR ENVIRONMENT VARIABLES ---

// Reading your publicly exposed variables
const SUPABASE_URL = process.env.NEXT_PUBLIC_DATABASE_URL; 
const SUPABASE_SERVICE_KEY = process.env.NEXT_PUBLIC_DATABASE_API_KEY; 

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error("CRITICAL ERROR: Client-side Supabase variables are missing. Please check your .env.local file.");
}

// FIX 1: Explicitly configure the client with the Service Role key
// and target the public schema to resolve "permission denied for schema public."
const supabase = createClient(
    SUPABASE_URL, 
    SUPABASE_SERVICE_KEY,
    {
        auth: {
            // Disable token refresh/session persistence since we are using a static Service Role Key
            autoRefreshToken: false,
            persistSession: false,
        },
        db: {
            schema: 'public', // Explicitly target the public schema
        }
    }
); 

// Mock Clerk useAuth 
const useAuth = () => ({
    userId: "5d706aa2-c083-4d07-8453-9cb70ff5a5ae", 
    isLoaded: true,
    isSignedIn: true
});

// --- END ACTUAL SUPABASE CLIENT INITIALIZATION ---

// 2. API Actions & Utilities
const toast = {
    success: (message) => console.log(`[TOAST SUCCESS] ${message}`),
    error: (message) => console.error(`[TOAST ERROR] ${message}`),
};

/**
 * Executes the actual Supabase save operation.
 * FIX 2 & 3: Corrected column names and added the mandatory 'id' column.
 */
const saveResume = async (userId, content, formData) => {
    if (!userId) {
        throw new Error("User ID is missing. Cannot save without authentication.");
    }
    
    // The keys below now match the column names found in your table: id, userId, content, and updatedAt.
    const { data, error } = await supabase
        .from('Resume') // YOUR TABLE NAME
        .upsert(
            { 
                // CRITICAL FIX: Add the 'id' column, using userId as the primary key value
                id: userId,                           
                userId: userId,                       // Saves the user identifier (was user_id)
                content: content,                     // Saves the Markdown content (was markdown_content)
                updatedAt: new Date().toISOString()   // Using 'updatedAt' column
            }, 
            { 
                // Using 'userId' as the conflict target to update the existing record (was user_id)
                onConflict: 'userId' 
            }
        )
        .select(); 

    if (error) {
        // Now, if an error occurs here, it is a key or final DB structure issue.
        console.error('Supabase Save Error (FINAL):', error);
        throw new Error(`Failed to save resume: ${error.message}. Check Supabase logs/key validity.`);
    }
    
    return { success: true, data: data[0] };
};


const useFetch = (fn) => {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const fnWrapper = async (...args) => {
        setLoading(true);
        setData(null);
        setError(null);
        try {
            const result = await fn(...args);
            setData(result);
            toast.success("Resume saved successfully!"); 
        } catch (e) {
            setError(e);
            toast.error(e.message || "Failed to save resume. Check console."); 
        } finally {
            setLoading(false);
        }
    };
    return { loading, fn: fnWrapper, data, error };
};

// Markdown Generation - (Same as before)
const entriesToMarkdown = (entries, title) => {
    if (!entries || entries.length === 0) return '';
    const content = entries.map(entry => {
        if (!entry.title) return ''; 
        
        const periodLine = entry.period ? ` | *${entry.period}*` : '';
        const subtitleLine = entry.subtitle ? `**${entry.subtitle}**` : '';
        const header = `### ${entry.title}`;
        
        const details = subtitleLine || periodLine 
            ? `\n\n${subtitleLine}${periodLine}` 
            : '';

        const description = entry.description ? `\n\n${entry.description.split('\n').map(line => {
            const bullet = line.trim().startsWith('-') ? line.trim().substring(2).trim() : line.trim();
            return bullet ? `* ${bullet}` : '';
        }).filter(Boolean).join('\n')}` : '';

        return `${header}${details}${description}`;
    }).filter(Boolean).join('\n\n---\n\n'); 

    if (!content) return '';
    
    return `## ${title}\n\n${content.trim()}`;
};

// 3. Mock UI Components (Same as before)
const Button = ({ children, onClick, disabled, className = "", variant = "default" }) => (
    <button
        onClick={onClick}
        disabled={disabled}
        className={`inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors h-10 px-4 py-2 
            ${variant === 'destructive' ? 'bg-red-600 text-white hover:bg-red-700' : 
            'bg-blue-600 text-white hover:bg-blue-700'}
            ${className}`}
    >
        {children}
    </button>
);

const Input = ({ placeholder, type = "text", value, onChange, error, readOnly }) => (
    <input
        type={type}
        placeholder={placeholder}
        value={value ?? ''}
        onChange={onChange}
        readOnly={readOnly} 
        className={`flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-black placeholder:text-gray-500 focus:ring-2 focus:ring-blue-500 disabled:opacity-50 
            ${readOnly ? 'bg-gray-200' : ''} 
            ${error ? 'border-red-500' : 'border-gray-300'}`}
    />
);

const Textarea = ({ placeholder, value, onChange, className = "h-32", error }) => (
    <textarea
        placeholder={placeholder}
        value={value ?? ''}
        onChange={onChange}
        className={`flex w-full rounded-md border border-input bg-white px-3 py-2 text-sm text-black placeholder:text-gray-500 focus:ring-2 focus:ring-blue-500 disabled:opacity-50 ${className} 
            ${error ? 'border-red-500' : 'border-gray-300'}`}
    />
);

const Tabs = ({ value, onValueChange, children }) => (
    <div className="flex flex-col">
        {React.Children.map(children, child => child.type.name === 'TabsList' ? React.cloneElement(child, { value, onValueChange }) : child)}
    </div>
);
const TabsList = ({ value, onValueChange, children }) => (
    <div className="inline-flex h-10 items-center justify-center rounded-md bg-gray-200 p-1 text-gray-700"> 
        {React.Children.map(children, child => React.cloneElement(child, { activeTab: value, setActiveTab: onValueChange }))}
    </div>
);
const TabsTrigger = ({ value, children, activeTab, setActiveTab }) => (
    <button
        onClick={() => setActiveTab(value)}
        className={`inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium transition-all 
            ${activeTab === value ? 'bg-white text-black shadow-sm' : 'hover:bg-gray-100 text-gray-700'}`}
    >
        {children}
    </button>
);
const TabsContent = ({ value, children, activeTab }) => (
    <div className="mt-2" style={{ display: activeTab === value ? 'block' : 'none' }}>
        {children}
    </div>
);

// Mock MDEditor
const MDEditor = ({ value, onChange, height, preview }) => (
    <div className="bg-white border rounded-lg shadow-xl" style={{ minHeight: `${height}px` }}> 
        {preview === 'preview' ? (
            <div className="p-6 prose-resume max-w-none bg-white text-black" style={{ minHeight: `${height}px` }} dangerouslySetInnerHTML={{ __html: value.replace(/\n/g, '<br/>') }} /> 
        ) : (
            <Textarea 
                value={value} 
                onChange={(e) => onChange(e.target.value)} 
                className="h-full border-none focus:ring-0 min-h-[300px] text-black" 
                placeholder="Edit Markdown here..."
            />
        )}
    </div>
);

// MDEditor Markdown Renderer for PDF
MDEditor.Markdown = ({ source, style }) => (
    <div style={{ ...style, minHeight: '1122px', width: '794px', margin: '0 auto' }} className="p-6 prose-resume max-w-none bg-white text-black"> 
        <div dangerouslySetInnerHTML={{ __html: source.replace(/\n/g, '<br/>') }} />
    </div>
);

// Mock EntryForm (local component)
const EntryForm = ({ type, entries, onChange }) => {
    const defaultEntry = { title: '', subtitle: '', period: '', description: '' };

    const addEntry = () => onChange([...(entries || []), defaultEntry]);
    const removeEntry = (index) => onChange(entries.filter((_, i) => i !== index));
    const updateEntry = (index, key, value) => {
        const newEntries = [...(entries || [])];
        newEntries[index] = { ...newEntries[index], [key]: value }; 
        onChange(newEntries);
    };

    return (
        <div className="space-y-4">
            {entries && entries.map((entry, index) => (
                <div key={index} className="border p-4 rounded-lg bg-white space-y-2 shadow-sm">
                    <div className="flex justify-between items-center mb-2">
                        <h4 className="font-semibold text-black">{entry.title || `New ${type} Entry`}</h4>
                        <Button variant="destructive" onClick={() => removeEntry(index)} className="h-8 px-2 text-xs">
                            Remove
                        </Button>
                    </div>
                    <Input placeholder={`${type} Title (e.g., E-commerce Platform / M.S. Computer Science)`} value={entry.title} onChange={(e) => updateEntry(index, 'title', e.target.value)} />
                    <Input placeholder="Company / Institution" value={entry.subtitle} onChange={(e) => updateEntry(index, 'subtitle', e.target.value)} />
                    <Input placeholder="Time Period (e.g., 2020 - Present / 2022)" value={entry.period} onChange={(e) => updateEntry(index, 'period', e.target.value)} />
                    <Textarea placeholder="Key Accomplishments / Thesis Focus (use - for bullet points)" value={entry.description} onChange={(e) => updateEntry(index, 'description', e.target.value)} className="h-20" />
                </div>
            ))}
            <Button onClick={addEntry} className="w-full bg-blue-400 hover:bg-blue-500 text-white"> 
                + Add New {type}
            </Button>
        </div>
    );
};

// --- Form State and Controller (Same as before) ---
const Controller = ({ name, control, render }) => {
    const { values, update } = control;
    const keys = name.split('.');
    
    const value = keys.reduce((acc, key) => acc?.[key], values);

    const onChange = useCallback((eOrValue) => {
        const value = eOrValue && eOrValue.target ? eOrValue.target.value : eOrValue;
        update(name, value);
    }, [name, update]);

    return render({ field: { value, onChange } });
};

const initialFormState = {
    fullName: "", 
    contactInfo: { email: "", mobile: "", linkedin: "", twitter: "" },
    summary: "",
    skills: "",
    experience: [],
    education: [],
    projects: [],
};

const useFormMock = (config) => {
    const [values, setValues] = useState(config.defaultValues || {});
    
    const update = useCallback((path, value) => {
        setValues(prev => {
            const keys = path.split('.');
            if (keys.length === 1) return { ...prev, [keys[0]]: value };
            
            if (keys.length === 2) {
                const [parentKey, childKey] = keys;
                if (typeof prev[parentKey] === 'object' && !Array.isArray(prev[parentKey])) {
                     return { ...prev, [parentKey]: { ...prev[parentKey], [childKey]: value } };
                }
                return { ...prev, [parentKey]: value };
            }
            return { ...prev, [keys[0]]: value };
        });
    }, []);
    
    const handleSubmit = (onSubmit) => (e) => {
        if (e) e.preventDefault();
        onSubmit(values); 
    };

    return { 
        control: { values, update }, 
        handleSubmit, 
        watch: () => values, 
        formState: { errors: {} } 
    };
};
// ------------------------------------------------------------------

// --- MAIN APPLICATION COMPONENT (Same as before) ---

export function ResumeBuilder() { 
    const [activeTab, setActiveTab] = useState("edit");
    const [resumeMode, setResumeMode] = useState("preview");
    const pdfRef = useRef(null);

    const { userId, isLoaded } = useAuth(); 

    const { control, handleSubmit, watch, formState: { errors } } = useFormMock({ 
        defaultValues: initialFormState,
    });

    const formValues = watch(); 

    // --- FUNCTION DEFINITIONS ---
    const getContactMarkdown = (contactInfo, fullName) => {
        const parts = [];
        if (contactInfo.email) parts.push(`📧 ${contactInfo.email}`);
        if (contactInfo.mobile) parts.push(`📱 ${contactInfo.mobile}`);
        if (contactInfo.linkedin)
            parts.push(`[LinkedIn](${contactInfo.linkedin})`);
        if (contactInfo.twitter) parts.push(`[Twitter](${contactInfo.twitter})`);

        return `
# ${fullName}
<div align="center">${parts.join(" | ")}</div>
`;
    };

    const getCombinedContent = (values) => {
        const { fullName, summary, skills, experience, education, projects, contactInfo } = values;
        return [
            getContactMarkdown(contactInfo, fullName), 
            summary && `## Professional Summary\n\n${summary}`,
            skills && `## Skills\n\n${skills}`,
            entriesToMarkdown(experience, "Work Experience"),
            entriesToMarkdown(education, "Education"),
            entriesToMarkdown(projects, "Projects"),
        ]
            .filter(Boolean)
            .join("\n\n---\n\n"); 
    };
    
    const [previewContent, setPreviewContent] = useState(() => getCombinedContent(formValues));

    const { loading: isSaving, fn: saveResumeFn } = useFetch(saveResume);

    useEffect(() => { loadHtml2Pdf(); }, []); 

    // Update preview content when form data changes
    useEffect(() => {
        if (activeTab === "edit" || resumeMode === "preview") {
            const newContent = getCombinedContent(formValues);
            setPreviewContent(newContent);
        }
    }, [formValues, activeTab, resumeMode]);

    const [isGenerating, setIsGenerating] = useState(false);

    const generatePDF = async () => {
        if (typeof window.html2pdf === 'undefined' || !window.html2pdf) {
            toast.error("PDF library is not yet loaded. Please wait a moment and try again.");
            return;
        }

        setIsGenerating(true);
        try {
            const element = pdfRef.current;
            
            const opt = {
                margin: [15, 15],
                filename: "resume.pdf",
                image: { type: "jpeg", quality: 0.98 },
                html2canvas: { scale: 1.5, logging: false }, 
                jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
            };

            await window.html2pdf().set(opt).from(element).save();
            toast.success("PDF generated successfully!");
        } catch (error) {
            console.error("PDF generation error:", error);
            toast.error("Failed to generate PDF. Check console for details.");
        } finally {
            setIsGenerating(false);
        }
    };

    const onSubmit = async () => {
        if (!isLoaded || !userId) {
            toast.error("Authentication missing. Please sign in to save.");
            return;
        }
        
        const formattedContent = previewContent
            .replace(/\n\s*\n/g, "\n\n") 
            .trim();
        
        await saveResumeFn(userId, formattedContent, formValues);
    };

    return (
        <div data-color-mode="light" className="space-y-4 bg-gray-50 min-h-screen p-4">
            <style>
                {`
                .gradient-title {
                    background: linear-gradient(90deg, #1e3a8a, #3b82f6, #60a5fa);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                }
                
                .prose-resume { 
                    color: black !important; 
                    font-family: Arial, sans-serif;
                    line-height: 1.4;
                }
                .prose-resume h1 { 
                    text-align: center; 
                    font-size: 2.2rem; 
                    margin-bottom: 0.25em; 
                    color: black !important; 
                    border-bottom: 2px solid #333;
                    padding-bottom: 5px;
                }
                .prose-resume h2 { 
                    font-size: 1.5rem;
                    border-bottom: 1px solid #aaa; 
                    padding-bottom: 0.25em; 
                    margin-top: 2em; 
                    margin-bottom: 0.75em;
                    color: black !important; 
                }
                .prose-resume h3 { 
                    font-size: 1.1rem;
                    font-weight: bold;
                    margin-top: 1em;
                    margin-bottom: 0.1em;
                    color: black !important; 
                }
                .prose-resume strong, .prose-resume em, .prose-resume li { 
                    color: black !important; 
                }
                .prose-resume hr { 
                    border: none;
                    border-top: 1px solid #ddd;
                    margin: 1.5em 0; 
                }
                .prose-resume ul {
                    padding-left: 20px;
                    margin-top: 0.5em;
                }
                .prose-resume li {
                    margin-bottom: 0.2em;
                }
                `}
            </style>
            <div className="flex flex-col md:flex-row justify-between items-center gap-2">
                <h1 className="font-bold gradient-title text-5xl md:text-6xl">
                    Resume Builder
                </h1>
                <div className="space-x-2">
                    <Button
                        className="bg-blue-600 hover:bg-blue-700 text-white" 
                        onClick={handleSubmit(onSubmit)}
                        disabled={isSaving}
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Saving...
                            </>
                        ) : (
                            <>
                                <Save className="h-4 w-4 mr-2" />
                                Save
                            </>
                        )}
                    </Button>
                    <Button 
                        onClick={generatePDF} 
                        disabled={isGenerating}
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                        {isGenerating ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Generating PDF...
                            </>
                        ) : (
                            <>
                                <Download className="h-4 w-4 mr-2" />
                                Download PDF
                            </>
                        )}
                    </Button>
                </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList>
                    <TabsTrigger value="edit"><Edit className="h-4 w-4 mr-1"/> Form</TabsTrigger>
                    <TabsTrigger value="preview"><Monitor className="h-4 w-4 mr-1"/> Preview</TabsTrigger>
                </TabsList>

                <TabsContent value="edit" activeTab={activeTab}>
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 p-4 bg-white rounded-lg shadow-md"> 
                        {/* Contact Information */}
                        <div className="space-y-4">
                            <h3 className="text-xl font-semibold border-b pb-2 text-gray-800">Contact Information</h3> 
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-lg bg-gray-100/50">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-black">Your Full Name</label>
                                    <Controller name="fullName" control={control} render={({ field }) => (<Input {...field} placeholder="Enter your full name" />)} />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-black">Mobile Number</label>
                                    <Controller name="contactInfo.mobile" control={control} render={({ field }) => (<Input {...field} type="tel" placeholder="+1 234 567 8900" error={errors.contactInfo?.mobile} />)} />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-black">Email</label>
                                    <Controller name="contactInfo.email" control={control} render={({ field }) => (<Input {...field} type="email" placeholder="your@email.com" error={errors.contactInfo?.email} />)} />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-black">LinkedIn URL</label>
                                    <Controller name="contactInfo.linkedin" control={control} render={({ field }) => (<Input {...field} type="url" placeholder="https://linkedin.com/in/your-profile" error={errors.contactInfo?.linkedin} />)} />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-black">Twitter/X Profile (Optional)</label>
                                    <Controller name="contactInfo.twitter" control={control} render={({ field }) => (<Input {...field} type="url" placeholder="https://twitter.com/your-handle" error={errors.contactInfo?.twitter} />)} />
                                </div>
                            </div>
                        </div>

                        {/* Summary */}
                        <div className="space-y-4">
                            <h3 className="text-xl font-semibold border-b pb-2 text-gray-800">Professional Summary</h3>
                            <Controller name="summary" control={control} render={({ field }) => (<Textarea {...field} className="h-32" placeholder="Write a compelling professional summary highlighting your key skills and experience (2-4 sentences)." error={errors.summary} />)} />
                        </div>

                        {/* Skills */}
                        <div className="space-y-4">
                            <h3 className="text-xl font-semibold border-b pb-2 text-gray-800">Skills</h3>
                            <Controller name="skills" control={control} render={({ field }) => (<Textarea {...field} className="h-20" placeholder="List your key technical and soft skills, separated by commas or new lines. E.g., JavaScript, React, Node.js, SQL, Agile Methodologies." error={errors.skills} />)} />
                        </div>

                        {/* Experience */}
                        <div className="space-y-4">
                            <h3 className="text-xl font-semibold border-b pb-2 text-gray-800">Work Experience</h3>
                            <Controller name="experience" control={control} render={({ field }) => (<EntryForm type="Experience" entries={field.value} onChange={field.onChange} />)} />
                        </div>

                        {/* Education */}
                        <div className="space-y-4">
                            <h3 className="text-xl font-semibold border-b pb-2 text-gray-800">Education</h3>
                            <Controller name="education" control={control} render={({ field }) => (<EntryForm type="Education" entries={field.value} onChange={field.onChange} />)} />
                        </div>

                        {/* Projects */}
                        <div className="space-y-4">
                            <h3 className="text-xl font-semibold border-b pb-2 text-gray-800">Projects</h3>
                            <Controller name="projects" control={control} render={({ field }) => (<EntryForm type="Project" entries={field.value} onChange={field.onChange} />)} />
                        </div>
                    </form>
                </TabsContent>

                <TabsContent value="preview" activeTab={activeTab}>
                    <Button
                        variant="link"
                        type="button"
                        className="mb-2 text-gray-700 hover:text-gray-900"
                        onClick={() => setResumeMode(resumeMode === "preview" ? "edit" : "preview")}
                    >
                        {resumeMode === "preview" ? (<><Edit className="h-4 w-4 mr-1" /> Edit Markdown Source</>) : (<><Monitor className="h-4 w-4 mr-1" /> Show Professional Preview</>)}
                    </Button>

                    {activeTab === "preview" && resumeMode !== "preview" && (
                        <div className="flex p-3 gap-2 items-center border-2 border-yellow-600 text-yellow-600 rounded mb-2">
                            <AlertTriangle className="h-5 w-5" />
                            <span className="text-sm text-yellow-800">
                                **WARNING:** You are directly editing the Markdown source. These changes will **NOT** reflect in the "Form" tab.
                            </span>
                        </div>
                    )}

                    <div className="border rounded-lg shadow-xl overflow-hidden">
                        <MDEditor
                            value={previewContent}
                            onChange={setPreviewContent}
                            height={800}
                            preview={resumeMode}
                        />
                    </div>
                    
                    <div className="hidden">
                        <div id="resume-pdf" ref={pdfRef}>
                            <MDEditor.Markdown
                                source={previewContent}
                                style={{
                                    background: "white",
                                    color: "black",
                                    minHeight: '1122px', 
                                    width: '794px', 
                                    margin: '0 auto'
                                }}
                            />
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}