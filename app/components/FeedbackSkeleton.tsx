const FeedbackSkeleton = () => {
    return (
        <div className="flex flex-col gap-8 animate-pulse">
            {/* Summary Skeleton */}
            <div className="space-y-4">
                <div className="h-8 bg-gray-200 rounded-lg w-1/3"></div>
                <div className="grid grid-cols-2 gap-4">
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="space-y-2">
                            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                            <div className="h-6 bg-gray-200 rounded w-1/2"></div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ATS Score Skeleton */}
            <div className="space-y-4">
                <div className="h-8 bg-gray-200 rounded-lg w-1/4"></div>
                <div className="h-12 bg-gray-200 rounded-full w-1/3"></div>
                <div className="space-y-2">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="h-4 bg-gray-200 rounded w-full"></div>
                    ))}
                </div>
            </div>

            {/* Details Skeleton */}
            <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                    <div key={i} className="space-y-2">
                        <div className="h-6 bg-gray-200 rounded w-1/4"></div>
                        <div className="h-4 bg-gray-200 rounded w-full"></div>
                        <div className="h-4 bg-gray-200 rounded w-full"></div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default FeedbackSkeleton;
